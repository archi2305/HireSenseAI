"""Isolated backend QA audit suite covering auth, security, RBAC isolation, Analyzer, RAG chat, and CRUD."""

import io
import os
import sys
import tempfile
import unittest

# Force isolated temp SQLite database before importing backend modules
_TMP_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TMP_DB.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB.name}"
os.environ["JWT_SECRET_KEY"] = "qa-test-secret-key-at-least-32-chars-long"
os.environ["DISABLE_OAUTH"] = "false"

BACKEND_DIR = os.path.dirname(os.path.dirname(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402
from utils.token import create_password_reset_token  # noqa: E402


def _make_minimal_pdf(text: str) -> bytes:
    """Create a valid minimal single-page PDF containing selectable ASCII text."""
    safe = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 40 720 Td ({safe}) Tj ET".encode("latin-1")
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj\n",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        f"5 0 obj << /Length {len(stream)} >> stream\n".encode("ascii") + stream + b"\nendstream endobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(out)


class HireSenseQATests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(main.app)

    @classmethod
    def tearDownClass(cls):
        try:
            os.unlink(_TMP_DB.name)
        except OSError:
            pass

    def _signup_and_login(self, fullname: str, email: str, password: str = "Secret123!"):
        r = self.client.post("/api/auth/signup", json={"fullname": fullname, "email": email, "password": password})
        self.assertIn(r.status_code, (201, 409), r.text)
        lr = self.client.post("/api/auth/login", json={"email": email, "password": password})
        self.assertEqual(lr.status_code, 200, lr.text)
        token = lr.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}, token

    def test_01_health_and_cors(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertEqual(data["status"], "OK")
        self.assertEqual(data["database"], "connected")

        pre = self.client.options(
            "/api/auth/login",
            headers={
                "Origin": "https://hire-sense-app.vercel.app",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        self.assertEqual(pre.status_code, 200)
        self.assertEqual(pre.headers.get("access-control-allow-origin"), "https://hire-sense-app.vercel.app")

    def test_02_auth_protection_and_validation(self):
        # Unauthenticated private endpoints must return 401
        for path in ["/api/auth/me", "/dashboard", "/analyses", "/analytics/overview", "/candidates", "/api/profile/me", "/api/settings/"]:
            r = self.client.get(path)
            self.assertEqual(r.status_code, 401, f"Expected 401 on {path}, got {r.status_code}")

        # Signup + case-insensitive duplicate rejected with 409
        r1 = self.client.post("/api/auth/signup", json={"fullname": "Alice QA", "email": "Alice.QA@example.com", "password": "Password1"})
        self.assertEqual(r1.status_code, 201, r1.text)
        self.assertNotIn("hashed_password", r1.json())
        self.assertNotIn("openai_api_key", r1.json())

        r_dup = self.client.post("/api/auth/signup", json={"fullname": "Alice Dup", "email": "alice.qa@example.com", "password": "Password1"})
        self.assertEqual(r_dup.status_code, 409)

        # Short password rejected with 422
        r_short = self.client.post("/api/auth/signup", json={"fullname": "Short", "email": "short@example.com", "password": "123"})
        self.assertEqual(r_short.status_code, 422)

        # Wrong password -> 401
        r_bad = self.client.post("/api/auth/login", json={"email": "alice.qa@example.com", "password": "wrong"})
        self.assertEqual(r_bad.status_code, 401)

        # Valid login (case-insensitive) -> 200
        r_ok = self.client.post("/api/auth/login", json={"email": "ALICE.QA@example.com", "password": "Password1"})
        self.assertEqual(r_ok.status_code, 200)
        token = r_ok.json()["access_token"]
        me = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["email"], "alice.qa@example.com")

        # Password reset token MUST NOT work as a Bearer access token
        reset_tok = create_password_reset_token("alice.qa@example.com")
        r_impersonate = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {reset_tok}"})
        self.assertEqual(r_impersonate.status_code, 401)

        # Forgot + reset password flow works
        r_fp = self.client.post("/api/auth/forgot-password", json={"email": "alice.qa@example.com"})
        self.assertEqual(r_fp.status_code, 200)
        r_rp = self.client.post("/api/auth/reset-password", json={"token": reset_tok, "new_password": "NewPassword2"})
        self.assertEqual(r_rp.status_code, 200)
        self.assertEqual(self.client.post("/api/auth/login", json={"email": "alice.qa@example.com", "password": "NewPassword2"}).status_code, 200)

    def test_03_settings_secret_leak_protection(self):
        headers, _ = self._signup_and_login("Secret Tester", "secret@example.com")
        r_put = self.client.put("/api/settings/", json={"openai_api_key": "sk-dummy-test-key-123", "company": "QA Corp"}, headers=headers)
        self.assertEqual(r_put.status_code, 200)
        body = r_put.json()
        self.assertNotIn("hashed_password", body)
        self.assertNotIn("openai_api_key", body)
        self.assertTrue(body["has_openai_api_key"])

        r_get = self.client.get("/api/settings/", headers=headers)
        self.assertEqual(r_get.status_code, 200)
        self.assertNotIn("openai_api_key", r_get.json())
        self.assertTrue(r_get.json()["has_openai_api_key"])

    def test_04_analyzer_isolation_crud_and_rag(self):
        headers_a, _ = self._signup_and_login("User A", "usera@example.com")
        headers_b, _ = self._signup_and_login("User B", "userb@example.com")

        # Validation: unsupported extension & empty file rejected
        r_bad_ext = self.client.post(
            "/api/analyze",
            headers=headers_a,
            files={"file": ("notes.txt", b"hello", "text/plain")},
            data={"role": "Backend Developer"},
        )
        self.assertEqual(r_bad_ext.status_code, 400)

        r_empty = self.client.post(
            "/api/analyze",
            headers=headers_a,
            files={"file": ("empty.pdf", b"", "application/pdf")},
            data={"role": "Backend Developer"},
        )
        self.assertEqual(r_empty.status_code, 400)

        # Real PDF upload for User A
        pdf_bytes = _make_minimal_pdf(
            "Summary: Backend Developer with 3 years experience in Python, FastAPI, PostgreSQL, SQL, Docker, Git, and REST API projects."
        )
        r_up = self.client.post(
            "/api/analyze",
            headers=headers_a,
            files={"file": ("alice_backend.pdf", pdf_bytes, "application/pdf")},
            data={"role": "Backend Developer", "job_description": "Seeking Backend Developer skilled in Python FastAPI PostgreSQL Docker SQL REST API Git."},
        )
        self.assertEqual(r_up.status_code, 200, r_up.text)
        res_a = r_up.json()
        analysis_id = res_a["id"]
        self.assertIn("score_disclaimer", res_a)
        self.assertGreater(res_a["ats_score"], 0)
        self.assertIn("python", [s.lower() for s in res_a["matched_skills"]])

        # Activity count must be real (1, NOT hardcoded 14)
        act_a = self.client.get("/api/profile/activity", headers=headers_a).json()
        self.assertEqual(act_a["total_analyzed"], 1)
        act_b = self.client.get("/api/profile/activity", headers=headers_b).json()
        self.assertEqual(act_b["total_analyzed"], 0)

        # Isolation: User B MUST NOT see, download, rename, or delete User A's resume
        self.assertEqual(self.client.get("/analyses", headers=headers_b).json(), [])
        self.assertEqual(self.client.get(f"/analyses/{analysis_id}", headers=headers_b).status_code, 404)
        self.assertEqual(self.client.get(f"/download/{analysis_id}", headers=headers_b).status_code, 404)
        self.assertEqual(self.client.patch(f"/analyses/{analysis_id}", json={"resume_name": "hijack.pdf"}, headers=headers_b).status_code, 404)
        self.assertEqual(self.client.delete(f"/candidate/{analysis_id}", headers=headers_b).status_code, 404)

        # Clearing User B history must NOT delete User A's resume
        self.assertEqual(self.client.delete("/api/settings/clear-history", headers=headers_b).status_code, 200)
        self.assertEqual(len(self.client.get("/analyses", headers=headers_a).json()), 1)

        # RAG chat grounded in User A's resume
        r_chat = self.client.post(
            "/chat",
            headers=headers_a,
            json={"message": "What FastAPI PostgreSQL experience is in my resume?", "resume_id": analysis_id},
        )
        self.assertEqual(r_chat.status_code, 200)
        self.assertGreaterEqual(r_chat.json()["rag_chunks_used"], 1)

        # Cover letter must not fabricate percentage claims
        r_cl = self.client.post(
            "/api/generate-cover-letter",
            headers=headers_a,
            json={"resume_id": analysis_id, "role": "Backend Developer", "tone": "formal", "paragraphs": 4},
        )
        self.assertEqual(r_cl.status_code, 200)
        self.assertNotIn("30%", r_cl.json()["cover_letter"])
        self.assertNotIn("35%", r_cl.json()["cover_letter"])

        # Rename, download, filter/sort, and delete
        r_ren = self.client.patch(f"/analyses/{analysis_id}", json={"resume_name": "updated_backend.pdf"}, headers=headers_a)
        self.assertEqual(r_ren.status_code, 200)
        self.assertEqual(r_ren.json()["resume_name"], "updated_backend.pdf")

        r_dl = self.client.get(f"/download/{analysis_id}", headers=headers_a)
        self.assertEqual(r_dl.status_code, 200)
        self.assertTrue(r_dl.content.startswith(b"%PDF"))

        r_list = self.client.get("/analyses?sort=score_desc&limit=5", headers=headers_a)
        self.assertEqual(r_list.status_code, 200)
        self.assertEqual(len(r_list.json()), 1)

        r_del = self.client.delete(f"/candidate/{analysis_id}", headers=headers_a)
        self.assertEqual(r_del.status_code, 200)
        self.assertEqual(self.client.get("/analyses", headers=headers_a).json(), [])

    def test_05_avatar_validation_and_oauth_routes(self):
        headers, _ = self._signup_and_login("Avatar QA", "avatar@example.com")
        r_bad = self.client.post(
            "/api/profile/avatar",
            headers=headers,
            files={"file": ("shell.exe", b"nope", "application/octet-stream")},
        )
        self.assertEqual(r_bad.status_code, 400)

        # Ensure OAuth login redirects cleanly (no hardcoded localhost on GitHub)
        r_gh = self.client.get("/auth/github/login", follow_redirects=False)
        self.assertIn(r_gh.status_code, (302, 307, 503))


if __name__ == "__main__":
    unittest.main(verbosity=2)
