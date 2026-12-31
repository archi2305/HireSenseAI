from datetime import datetime
import logging
import os
import re
import shutil
import uuid
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy import or_, text
from sqlalchemy.orm import Session
from starlette.middleware.sessions import SessionMiddleware

# Load environment variables explicitly from backend/.env
BASE_DIR = os.path.dirname(__file__)
DOTENV_PATH = os.path.join(BASE_DIR, ".env")
load_dotenv(DOTENV_PATH, override=False)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("hiresense-backend")

SCORE_DISCLAIMER = (
    "This ATS score is an estimated compatibility score based on keyword, skill, experience, "
    "project, and formatting signals. It is not a guarantee of shortlisting or selection."
)

ROLE_JD_TEMPLATES = {
    "frontend developer": "Frontend Developer role requiring javascript, react, html, css, git, rest api.",
    "backend developer": "Backend Developer role requiring python, fastapi, sql, postgresql, docker, git, rest api.",
    "full stack developer": "Full Stack Developer role requiring javascript, react, node, python, sql, docker, git.",
    "software engineer": "Software Engineer role requiring python, java, sql, git, docker, rest api.",
    "data analyst": "Data Analyst role requiring sql, python, postgresql, machine learning, git.",
    "machine learning engineer": "Machine Learning Engineer role requiring python, machine learning, ai, sql, docker, aws.",
    "devops engineer": "DevOps Engineer role requiring docker, kubernetes, aws, git, python, rest api.",
    "cloud engineer": "Cloud Engineer role requiring aws, docker, kubernetes, python, git, rest api.",
    "mobile app developer": "Mobile App Developer role requiring javascript, react, api integration, git.",
}


def _default_job_description(role: str) -> str:
    role_key = (role or "").strip().lower()
    if role_key in ROLE_JD_TEMPLATES:
        return ROLE_JD_TEMPLATES[role_key]
    return (
        "General Software Engineer role requiring python, javascript, sql, git, rest api, "
        "docker, and solid software engineering fundamentals."
    )


def _is_truthy(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "on"}


try:
    from services.rag_chat import call_groq_chat, retrieve_relevant_chunks
    from services.resume_parser import extract_text_from_file, extract_text_from_pdf
    from services.skill_matcher import (
        calculate_ats_score,
        calculate_job_description_match,
        detect_best_role,
        extract_resume_sections,
        generate_interview_questions,
    )
    from services.suggestion_engine import (
        generate_smart_suggestions,
        generate_suggestions,
        improve_bullet_line,
    )
    from database import SessionLocal, engine, get_db
    import models
    from models import ResumeAnalysis
    import schemas
    from routes import auth, oauth, password, profile, settings
    from routes.auth import get_current_user, get_optional_user
except ImportError:
    from backend.services.rag_chat import call_groq_chat, retrieve_relevant_chunks
    from backend.services.resume_parser import extract_text_from_file, extract_text_from_pdf
    from backend.services.skill_matcher import (
        calculate_ats_score,
        calculate_job_description_match,
        detect_best_role,
        extract_resume_sections,
        generate_interview_questions,
    )
    from backend.services.suggestion_engine import (
        generate_smart_suggestions,
        generate_suggestions,
        improve_bullet_line,
    )
    from backend.database import SessionLocal, engine, get_db
    import backend.models as models
    from backend.models import ResumeAnalysis
    import backend.schemas as schemas
    from backend.routes import auth, oauth, password, profile, settings
    from backend.routes.auth import get_current_user, get_optional_user

try:
    models.Base.metadata.create_all(bind=engine)
    logger.info("Database tables ensured")
except Exception as exc:
    logger.exception("Database initialization error: %s", exc)


class DashboardStats(BaseModel):
    total_resumes: int
    avg_score: float
    total_analyses: int
    system_status: str


class BulletImproveRequest(BaseModel):
    bullet: str
    context: Optional[str] = None


class ChatRequest(BaseModel):
    message: str
    history: Optional[List[str]] = None
    role: Optional[str] = None
    resume_id: Optional[int] = None


class CoverLetterRequest(BaseModel):
    role: Optional[str] = None
    job_description: Optional[str] = None
    resume_id: Optional[int] = None
    matched_skills: Optional[List[str]] = None
    highlights: Optional[List[str]] = None
    tone: Optional[str] = "formal"
    paragraphs: Optional[int] = 4


class RecalculateRequest(BaseModel):
    analysis_id: int
    role: Optional[str] = None
    job_description: Optional[str] = None


class InterviewQuestionRequest(BaseModel):
    analysis_id: Optional[int] = None
    role: Optional[str] = None
    resume_text: Optional[str] = None


app = FastAPI(title="HireSense AI Backend", version="2.0.0")

# Session middleware for OAuth flows
SESSION_SECRET = os.environ.get("SESSION_SECRET", "dev-only-session-secret-change-in-production")
app.add_middleware(SessionMiddleware, secret_key=SESSION_SECRET)

# Strict CORS origin allowlist (avoid wildcard "*" combined with allow_credentials=True)
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
_frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")
DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://hire-sense-app.vercel.app",
]
ALLOWED_ORIGINS = sorted(
    {
        *(origin.strip().rstrip("/") for origin in _raw_origins.split(",") if origin.strip()),
        *([_frontend_url] if _frontend_url else []),
        *DEFAULT_ORIGINS,
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"^https://hire-sense-app.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DISABLE_OAUTH = _is_truthy(os.getenv("DISABLE_OAUTH", "true"))
if DISABLE_OAUTH:
    logger.warning("OAuth routes are disabled (DISABLE_OAUTH=true)")


def _safe_include_router(router, prefix: str, tags: list[str], name: str):
    try:
        app.include_router(router, prefix=prefix, tags=tags)
        logger.info("Router loaded: %s", name)
    except Exception as exc:
        logger.exception("Failed to load router '%s': %s", name, exc)


_safe_include_router(auth.router, prefix="/api/auth", tags=["auth"], name="auth")
if not DISABLE_OAUTH:
    _safe_include_router(oauth.router, prefix="/auth", tags=["oauth"], name="oauth")
else:
    @app.get("/auth/{provider}/login")
    def oauth_disabled_login(provider: str):
        target = _frontend_url or "https://hire-sense-app.vercel.app"
        clean_provider = provider if provider in {"google", "github"} else "oauth"
        return RedirectResponse(url=f"{target}/login?error={clean_provider}_disabled")

    @app.get("/auth/{provider}/callback")
    def oauth_disabled_callback(provider: str):
        target = _frontend_url or "https://hire-sense-app.vercel.app"
        clean_provider = provider if provider in {"google", "github"} else "oauth"
        return RedirectResponse(url=f"{target}/login?error={clean_provider}_disabled")

_safe_include_router(password.router, prefix="/api/auth", tags=["password"], name="password")
_safe_include_router(profile.router, prefix="/api", tags=["profile"], name="profile")
_safe_include_router(settings.router, prefix="/api/settings", tags=["settings"], name="settings")

os.makedirs("uploads/avatars", exist_ok=True)
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/avatars", StaticFiles(directory="uploads/avatars"), name="avatars")


def _get_owned_analysis(db: Session, analysis_id: int, current_user: models.User) -> ResumeAnalysis:
    analysis = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.id == analysis_id, ResumeAnalysis.user_id == current_user.id)
        .first()
    )
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    return analysis


def _user_analyses_query(db: Session, current_user: models.User):
    return db.query(ResumeAnalysis).filter(ResumeAnalysis.user_id == current_user.id)


@app.on_event("startup")
def startup_diagnostics():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        logger.info("Database connection check passed")
    except Exception as exc:
        logger.exception("Database connection check failed: %s", exc)
    logger.info(
        "Startup summary | DISABLE_OAUTH=%s | GROQ_CONFIGURED=%s | DATABASE_URL_SET=%s | ORIGINS=%d",
        DISABLE_OAUTH,
        bool(os.getenv("GROQ_API_KEY")),
        bool(os.getenv("DATABASE_URL")),
        len(ALLOWED_ORIGINS),
    )


@app.get("/health")
def health_check():
    db_status = "connected"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"
    return {
        "status": "OK" if db_status == "connected" else "DEGRADED",
        "database": db_status,
        "groq_configured": bool(os.getenv("GROQ_API_KEY")),
        "oauth_enabled": not DISABLE_OAUTH,
        "google_oauth_enabled": (not DISABLE_OAUTH) and bool(os.getenv("GOOGLE_CLIENT_ID") and os.getenv("GOOGLE_CLIENT_SECRET")),
        "github_oauth_enabled": (not DISABLE_OAUTH) and bool(os.getenv("GITHUB_CLIENT_ID") and os.getenv("GITHUB_CLIENT_SECRET")),
    }


@app.get("/")
def root():
    return {
        "message": "HireSense AI backend is running",
        "health": "/health",
        "docs": "/docs",
    }


@app.post("/analyze")
@app.post("/analyze-resume")
@app.post("/upload-resume")
@app.post("/api/analyze")
@app.post("/api/analyze-resume")
async def upload_resume(
    file: UploadFile = File(None),
    resume: UploadFile = File(None),
    role: str = Form(""),
    job_description: str = Form(""),
    job_role: str = Form(""),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    uploaded_file = file or resume
    selected_role = (role or job_role or "").strip()
    effective_role = selected_role or "Not specified"

    if uploaded_file is None or not uploaded_file.filename:
        raise HTTPException(
            status_code=400,
            detail={"code": "NO_FILE_SELECTED", "message": "Please select a resume file to upload."},
        )

    safe_filename = os.path.basename(uploaded_file.filename)
    allowed_extensions = {".pdf", ".docx"}
    file_ext = os.path.splitext(safe_filename.lower())[1]
    if file_ext not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "INVALID_FILE_FORMAT",
                "message": "Invalid file format. Please upload a PDF or DOCX file.",
            },
        )

    unique_filename = f"{uuid.uuid4().hex}{file_ext}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(uploaded_file.file, buffer)

        file_size = os.path.getsize(file_path)
        if file_size == 0:
            raise HTTPException(
                status_code=400,
                detail={"code": "EMPTY_FILE", "message": "The uploaded file is empty."},
            )
        max_size_bytes = 10 * 1024 * 1024
        if file_size > max_size_bytes:
            raise HTTPException(
                status_code=400,
                detail={"code": "FILE_TOO_LARGE", "message": "File exceeds the 10 MB limit."},
            )

        resume_text = extract_text_from_file(file_path, safe_filename)
        parsing_warning = None
        if not resume_text.strip():
            parsing_warning = (
                "No selectable text was found in this document (it may be scanned or image-based). "
                "Estimated compatibility results may be limited."
            )

        if not selected_role:
            detected_role = detect_best_role(resume_text)
            if detected_role:
                effective_role = detected_role

        jd = (job_description or "").strip() or _default_job_description(effective_role)
        parsed_sections = extract_resume_sections(resume_text)
        jd_match = calculate_job_description_match(
            resume_text,
            jd,
            selected_role=effective_role if effective_role != "Not specified" else None,
        )

        ats_score, matched_skills, missing_skills, score_breakdown = calculate_ats_score(
            resume_text,
            jd,
            selected_role=effective_role if effective_role != "Not specified" else None,
        )
        suggestions = generate_suggestions(
            missing_skills, role=effective_role, score_breakdown=score_breakdown
        )
        ai_suggestions = generate_smart_suggestions(
            missing_skills, role=effective_role, resume_text=resume_text
        )
        suggestions_text = "\n".join(f"- {item}" for item in suggestions)

        db_analysis = ResumeAnalysis(
            user_id=current_user.id,
            resume_name=safe_filename,
            job_role=effective_role,
            ats_score=ats_score,
            matched_skills=matched_skills,
            missing_skills=missing_skills,
            suggestions=suggestions_text,
            file_path=file_path,
            created_at=datetime.utcnow(),
        )
        db.add(db_analysis)
        db.commit()
        db.refresh(db_analysis)

        return {
            "message": "success",
            "id": db_analysis.id,
            "resume_name": db_analysis.resume_name,
            "job_role": db_analysis.job_role,
            "ats_score": db_analysis.ats_score,
            "score_disclaimer": SCORE_DISCLAIMER,
            "matched_skills": db_analysis.matched_skills,
            "missing_skills": db_analysis.missing_skills,
            "suggestions": suggestions,
            "ai_suggestions": ai_suggestions,
            "score_breakdown": score_breakdown,
            "jd_match": jd_match,
            "parsed_sections": parsed_sections,
            "suggestions_text": db_analysis.suggestions,
            "created_at": db_analysis.created_at,
            "warning": parsing_warning,
        }
    except HTTPException:
        db.rollback()
        if os.path.exists(file_path):
            os.remove(file_path)
        raise
    except Exception as exc:
        db.rollback()
        logger.exception("Analyze failed for user %s: %s", current_user.id, exc)
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(
            status_code=500,
            detail={"code": "SERVER_ERROR", "message": "Unable to analyze resume right now."},
        )


@app.post("/bulk-upload")
async def bulk_upload(
    resumes: List[UploadFile] = File(...),
    job_description: str = Form(""),
    job_role: str = Form(""),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    results = []
    for resume in resumes:
        safe_name = os.path.basename(resume.filename or "uploaded_resume")
        file_ext = os.path.splitext(safe_name.lower())[1]
        if file_ext not in {".pdf", ".docx"}:
            results.append({"filename": safe_name, "status": "error", "message": "Unsupported file format."})
            continue

        unique_filename = f"{uuid.uuid4().hex}{file_ext}"
        file_path = os.path.join(UPLOAD_DIR, unique_filename)
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(resume.file, buffer)
            resume_text = extract_text_from_file(file_path, safe_name)
            effective_role = job_role or detect_best_role(resume_text) or "Not specified"
            effective_jd = job_description or _default_job_description(effective_role)
            ats_score, matched_skills, missing_skills, score_breakdown = calculate_ats_score(
                resume_text,
                effective_jd,
                selected_role=effective_role if effective_role != "Not specified" else None,
            )
            suggestions = generate_suggestions(
                missing_skills, role=effective_role, score_breakdown=score_breakdown
            )
            db_analysis = ResumeAnalysis(
                user_id=current_user.id,
                resume_name=safe_name,
                job_role=effective_role,
                ats_score=ats_score,
                matched_skills=matched_skills,
                missing_skills=missing_skills,
                suggestions="\n".join(f"- {item}" for item in suggestions),
                file_path=file_path,
                created_at=datetime.utcnow(),
            )
            db.add(db_analysis)
            db.commit()
            db.refresh(db_analysis)
            results.append(
                {
                    "filename": safe_name,
                    "status": "success",
                    "id": db_analysis.id,
                    "score_breakdown": score_breakdown,
                }
            )
        except Exception as exc:
            db.rollback()
            if os.path.exists(file_path):
                os.remove(file_path)
            results.append({"filename": safe_name, "status": "error", "message": str(exc)})

    return {"processed": len(results), "results": results}


@app.post("/api/improve-bullet")
def improve_bullet(
    payload: BulletImproveRequest,
    current_user: models.User = Depends(get_current_user),
):
    improved = improve_bullet_line(payload.bullet, payload.context or "")
    return {
        "original": payload.bullet,
        "improved": improved,
        "tips": [
            "Replace bracketed placeholders with your own verified metrics",
            "Start with a clear action verb",
            "Only include tools and skills you genuinely used",
        ],
    }


@app.post("/chat")
def chat_assistant(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    message = (payload.message or "").strip()
    lower = message.lower()
    history = [h.strip() for h in (payload.history or []) if (h or "").strip()]
    role_context = (payload.role or "").strip()

    if not lower:
        return {
            "reply": "Ask me about ATS score estimates, role keywords, skill gaps, bullet point improvements, or cover letter structure.",
            "source": "local",
            "rag_chunks_used": 0,
        }

    # Strictly scope resume retrieval to the authenticated user's own analyses.
    analysis = None
    if payload.resume_id:
        analysis = (
            _user_analyses_query(db, current_user)
            .filter(ResumeAnalysis.id == payload.resume_id)
            .first()
        )
    if not analysis:
        analysis = _user_analyses_query(db, current_user).order_by(ResumeAnalysis.created_at.desc()).first()

    resume_text = ""
    matched_skills: List[str] = []
    missing_skills: List[str] = []
    if analysis:
        if not role_context:
            role_context = analysis.job_role or ""
        matched_skills = list(analysis.matched_skills or [])
        missing_skills = list(analysis.missing_skills or [])
        if analysis.file_path and os.path.exists(analysis.file_path):
            resume_text = extract_text_from_file(analysis.file_path, analysis.resume_name or "")

    retrieved_chunks = retrieve_relevant_chunks(message, resume_text, top_k=3) if resume_text else []

    # Use Groq LLM when GROQ_API_KEY is configured.
    groq_result = call_groq_chat(
        message=message,
        retrieved_chunks=retrieved_chunks,
        role_context=role_context,
        matched_skills=matched_skills,
        missing_skills=missing_skills,
        history=history,
    )
    if groq_result:
        return {
            **groq_result,
            "resume_id": analysis.id if analysis else None,
            "rag_chunks_used": len(retrieved_chunks),
        }

    # Deterministic, resume-grounded local fallback (never fabricates qualifications).
    roles = {
        "backend": "Backend Developer",
        "frontend": "Frontend Developer",
        "full stack": "Full Stack Developer",
        "mobile": "Mobile App Developer",
        "data analyst": "Data Analyst",
        "ml": "Machine Learning Engineer",
        "machine learning": "Machine Learning Engineer",
        "devops": "DevOps Engineer",
        "ui/ux": "UI/UX Designer",
        "cloud": "Cloud Engineer",
    }
    role_keywords = {
        "Backend Developer": "Python, FastAPI/Django, SQL, PostgreSQL, REST API, Docker, Git, Redis, Testing",
        "Frontend Developer": "JavaScript, TypeScript, React, HTML, CSS, Tailwind CSS, Accessibility, Responsive Design, Testing",
        "Full Stack Developer": "JavaScript, TypeScript, React, Node.js/Python, SQL, REST API, Docker, Git, System Design",
        "Data Analyst": "SQL, Python, Excel, Power BI/Tableau, Data Visualization, Statistics, A/B Testing",
        "Machine Learning Engineer": "Python, Machine Learning, scikit-learn/PyTorch, Feature Engineering, SQL, Docker, Model Evaluation",
    }
    detected = next((v for k, v in roles.items() if k in lower), None) or role_context

    if lower in {"hi", "hello", "hey", "hii"}:
        if analysis:
            reply = f"Hello! I have your latest resume ({analysis.resume_name}, estimated ATS score {int(analysis.ats_score or 0)}%). How can I help?"
        else:
            reply = "Hello! Upload a resume in the Analyzer to get personalized advice, or ask me about ATS compatibility and keywords."
    elif "keyword" in lower:
        target = detected or "Software Engineer"
        kw = role_keywords.get(target, "core role skills, API design, Git, testing, and measurable project outcomes")
        reply = f"Common keywords for {target}:\n{kw}\n\nOnly add keywords that reflect your genuine experience."
    elif "ats" in lower or "score" in lower:
        score_note = (
            f"Your latest resume ({analysis.resume_name}) has an estimated compatibility score of {int(analysis.ats_score or 0)}%."
            if analysis
            else "No resume is uploaded yet."
        )
        reply = (
            f"{score_note}\n"
            "Note: ATS scores are estimated compatibility scores — not a guarantee of shortlisting or selection.\n"
            "General guide: 80%+ is strong alignment, 60–79% is moderate, below 60% indicates notable keyword or section gaps."
        )
    elif "skill" in lower or "gap" in lower or "missing" in lower:
        if analysis and missing_skills:
            reply = (
                f"For {analysis.resume_name} ({analysis.job_role}), the top missing skills against the role benchmark are: "
                f"{', '.join(missing_skills[:8])}.\n"
                f"Matched skills detected: {', '.join(matched_skills[:10]) or 'none yet'}.\n"
                "Only add skills you have actually used in projects or coursework."
            )
        elif analysis:
            reply = f"No critical skill gaps were flagged for {analysis.resume_name}. Detected skills: {', '.join(matched_skills[:10]) or 'none'}."
        else:
            reply = "Upload a resume first so I can compare your actual skills against your target role."
    elif "bullet" in lower or "improve" in lower:
        reply = (
            "Structure bullets honestly as: Action Verb + What You Built + Tools Used + [Verified Outcome].\n"
            "Example template: 'Built [feature/service] with [actual stack], improving [metric] by [X%].'\n"
            "Avoid inventing metrics or claiming tools you have not used."
        )
    elif "summary" in lower:
        reply = (
            "Keep your summary to 2–3 concise lines: your focus area, verified core skills, and one factual highlight.\n"
            + (f"Skills verified in your resume: {', '.join(matched_skills[:6])}." if matched_skills else "")
        )
    elif "cover letter" in lower:
        reply = "Open the Cover Letter Generator to create an editable draft grounded strictly in your resume's matched skills and the job description."
    else:
        if retrieved_chunks:
            reply = (
                f"Based on your resume ({analysis.resume_name}), here is the most relevant excerpt I retrieved:\n\n"
                f"“{retrieved_chunks[0][:280]}...”\n\n"
                "Ask me specifically about missing skills, keywords, ATS estimate clarity, or bullet rewrites for deeper guidance."
            )
        else:
            reply = "I can help with ATS compatibility estimates, role keywords, missing skill gaps, bullet point templates, and cover letter drafting."

    return {
        "reply": reply,
        "source": "rag_local" if retrieved_chunks else "local",
        "resume_id": analysis.id if analysis else None,
        "rag_chunks_used": len(retrieved_chunks),
    }


@app.post("/api/generate-cover-letter")
def generate_cover_letter(
    payload: CoverLetterRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    role = (payload.role or "Software Engineer").strip()
    job_description = (payload.job_description or "").strip()
    matched_skills = [s.strip() for s in (payload.matched_skills or []) if s and s.strip()]
    highlights = [h.strip() for h in (payload.highlights or []) if h and h.strip()]
    tone = (payload.tone or "formal").strip().lower()
    paragraphs = max(3, min(5, int(payload.paragraphs or 4)))

    analysis = None
    if payload.resume_id:
        analysis = _get_owned_analysis(db, payload.resume_id, current_user)
        role = analysis.job_role or role
        if not matched_skills:
            matched_skills = list(analysis.matched_skills or [])
        if not highlights and analysis.file_path and os.path.exists(analysis.file_path):
            parsed_text = extract_text_from_file(analysis.file_path, analysis.resume_name or "")
            parsed = extract_resume_sections(parsed_text)
            highlights = parsed.get("projects_extracted", [])[:2]

    skills_sentence = (
        f"Based on my resume, my experience includes {', '.join(matched_skills[:6])}."
        if matched_skills
        else "I am eager to apply my background and continue building relevant technical skills for this role."
    )
    jd_sentence = (
        f"I noted the role highlights: {job_description[:220]}."
        if job_description
        else f"I am particularly interested in contributing to your team in the {role} capacity."
    )
    highlight_sentence = (
        f"A relevant highlight from my resume: {highlights[0]} [Add verified outcome or metric here]."
        if highlights
        else "[Add 1–2 factual project highlights and verified outcomes from your experience here]."
    )

    intro = (
        f"I am writing to express my interest in the {role} position."
        if tone == "formal"
        else f"I am excited to apply for the {role} role and contribute to your team."
    )
    signer = current_user.fullname or "[Your Name]"

    parts = [
        "Dear Hiring Manager,",
        intro,
        skills_sentence,
        highlight_sentence,
        jd_sentence,
        "Thank you for considering my application. I would welcome the opportunity to discuss how my verified skills align with your team's needs.",
        f"Sincerely,\n{signer}",
    ]
    body_count = min(paragraphs, 4)
    selected_middle = parts[1 : 1 + body_count]
    letter = "\n\n".join([parts[0], *selected_middle, parts[-2], parts[-1]])

    return {
        "cover_letter": letter,
        "note": "Review and replace any bracketed placeholders with factual details before sending.",
    }


@app.post("/api/recalculate-score")
def recalculate_score(
    payload: RecalculateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analysis = _get_owned_analysis(db, payload.analysis_id, current_user)
    if not analysis.file_path or not os.path.exists(analysis.file_path):
        raise HTTPException(status_code=404, detail="Original resume file not found on server.")

    resume_text = extract_text_from_file(analysis.file_path, analysis.resume_name or "")
    target_role = (payload.role or analysis.job_role or "Software Engineer").strip()
    effective_jd = (payload.job_description or "").strip() or _default_job_description(target_role)

    score, matched, missing, breakdown = calculate_ats_score(
        resume_text, effective_jd, selected_role=target_role
    )
    jd_match = calculate_job_description_match(
        resume_text, effective_jd, selected_role=target_role
    )
    suggestions = generate_suggestions(missing, role=target_role, score_breakdown=breakdown)
    ai_suggestions = generate_smart_suggestions(
        missing, role=target_role, resume_text=resume_text
    )

    try:
        analysis.job_role = target_role
        analysis.ats_score = score
        analysis.matched_skills = matched
        analysis.missing_skills = missing
        analysis.suggestions = "\n".join(f"- {item}" for item in suggestions)
        db.commit()
        db.refresh(analysis)
    except Exception as exc:
        db.rollback()
        logger.exception("Recalculate failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to save recalculated score.")

    return {
        "id": analysis.id,
        "job_role": analysis.job_role,
        "ats_score": analysis.ats_score,
        "score_disclaimer": SCORE_DISCLAIMER,
        "matched_skills": analysis.matched_skills,
        "missing_skills": analysis.missing_skills,
        "score_breakdown": breakdown,
        "jd_match": jd_match,
        "suggestions": suggestions,
        "ai_suggestions": ai_suggestions,
    }


@app.post("/api/interview-questions")
def interview_questions(
    payload: InterviewQuestionRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    resume_text = (payload.resume_text or "").strip()
    role = (payload.role or "").strip() or "Software Engineer"

    if payload.analysis_id:
        analysis = _get_owned_analysis(db, payload.analysis_id, current_user)
        if not payload.role:
            role = analysis.job_role or role
        if analysis.file_path and os.path.exists(analysis.file_path):
            resume_text = extract_text_from_file(analysis.file_path, analysis.resume_name or "")

    if not resume_text:
        return {
            "hr": ["Tell me about yourself and the work most relevant to this role."],
            "technical": [f"What core skills are most important for a {role} role?"],
            "project_based": ["Walk through a project you built and the measurable outcome."],
        }
    return generate_interview_questions(resume_text, role)


@app.post("/api/ats-format-check")
def ats_format_check(
    payload: RecalculateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analysis = _get_owned_analysis(db, payload.analysis_id, current_user)
    if not analysis.file_path or not os.path.exists(analysis.file_path):
        raise HTTPException(status_code=404, detail="Original resume file not found on server.")

    resume_text = extract_text_from_file(analysis.file_path, analysis.resume_name or "")
    parsed = extract_resume_sections(resume_text)
    checks = parsed.get("ats_format_check", {})
    issues = []
    if not checks.get("has_summary"):
        issues.append("Add a short summary section at the top.")
    if not checks.get("has_experience"):
        issues.append("Add a clear Experience section with dates and outcomes.")
    if not checks.get("has_projects"):
        issues.append("Add a Projects section describing tools and results.")
    if not checks.get("has_skills"):
        issues.append("Add a dedicated Skills section with verified tools.")
    if not checks.get("has_education"):
        issues.append("Add an Education section for ATS completeness.")
    return {"checks": checks, "issues": issues}


@app.post("/api/improve-resume")
def improve_resume(
    payload: RecalculateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analysis = _get_owned_analysis(db, payload.analysis_id, current_user)
    if not analysis.file_path or not os.path.exists(analysis.file_path):
        raise HTTPException(status_code=404, detail="Original resume file not found on server.")

    resume_text = extract_text_from_file(analysis.file_path, analysis.resume_name or "")
    bullets = [
        line.strip().lstrip("-•* ").strip()
        for line in resume_text.splitlines()
        if line.strip()
        and len(line.split()) >= 4
        and "@" not in line
        and "linkedin" not in line.lower()
        and "github" not in line.lower()
        and not line.lower().strip().startswith(("location:", "languages:", "skills:", "education:"))
        and not re.search(r"\+?\d[\d\s\-\(\)]{7,}", line)
    ][:5]
    improved = [improve_bullet_line(bullet, payload.role or analysis.job_role) for bullet in bullets]
    return {"original_bullets": bullets, "improved_bullets": improved}


@app.get("/api/global-search")
def global_search(
    q: str = "",
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = (q or "").strip().lower()
    if not query:
        return {"resumes": [], "skills": [], "roles": []}

    analyses = _user_analyses_query(db, current_user).order_by(ResumeAnalysis.created_at.desc()).all()
    resumes = []
    roles = set()
    skills = set()

    for item in analyses:
        if query in (item.resume_name or "").lower() or query in (item.job_role or "").lower():
            resumes.append(
                {
                    "id": item.id,
                    "resume_name": item.resume_name,
                    "job_role": item.job_role,
                    "ats_score": item.ats_score,
                }
            )
        if query in (item.job_role or "").lower():
            roles.add(item.job_role)
        for skill in item.matched_skills or []:
            if query in skill.lower():
                skills.add(skill)

    return {"resumes": resumes[:20], "skills": sorted(skills)[:20], "roles": sorted(r for r in roles if r)[:20]}


@app.patch("/analyses/{analysis_id}")
@app.put("/analyses/{analysis_id}/rename")
def rename_analysis(
    analysis_id: int,
    payload: schemas.RenameAnalysisRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analysis = _get_owned_analysis(db, analysis_id, current_user)
    new_name = os.path.basename(payload.resume_name.strip())
    if not new_name:
        raise HTTPException(status_code=400, detail="Resume name cannot be empty.")
    try:
        analysis.resume_name = new_name
        db.commit()
        db.refresh(analysis)
        return {
            "id": analysis.id,
            "resume_name": analysis.resume_name,
            "job_role": analysis.job_role,
            "ats_score": analysis.ats_score,
            "date": analysis.created_at.isoformat() if analysis.created_at else None,
        }
    except Exception as exc:
        db.rollback()
        logger.exception("Rename failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to rename resume.")


@app.delete("/candidate/{candidate_id}")
@app.delete("/analyses/{candidate_id}")
def delete_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    candidate = _get_owned_analysis(db, candidate_id, current_user)
    file_path = candidate.file_path
    try:
        db.delete(candidate)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Delete analysis failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to delete record.")

    if file_path and os.path.exists(file_path):
        try:
            os.remove(file_path)
        except OSError:
            pass
    return {"ok": True, "message": "Resume deleted successfully."}


@app.get("/download/{candidate_id}")
def download_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    candidate = _get_owned_analysis(db, candidate_id, current_user)
    file_path = candidate.file_path
    if not file_path or not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Resume file not found on server.")
    return FileResponse(
        path=file_path,
        filename=os.path.basename(candidate.resume_name or "resume.pdf"),
        media_type="application/octet-stream",
    )


@app.get("/dashboard", response_model=DashboardStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = _user_analyses_query(db, current_user)
    total = query.count()
    avg_score = 0.0
    if total > 0:
        scores = [float(a.ats_score or 0) for a in query.all()]
        avg_score = sum(scores) / total

    return DashboardStats(
        total_resumes=total,
        avg_score=round(avg_score, 2),
        total_analyses=total,
        system_status="Active",
    )


@app.get("/analyses")
@app.get("/analysis")
@app.get("/resumes")
def list_analyses(
    search: Optional[str] = None,
    role: Optional[str] = None,
    min_score: Optional[int] = Query(default=None, ge=0, le=100),
    sort: Optional[str] = Query(default="date_desc"),
    limit: Optional[int] = Query(default=None, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = _user_analyses_query(db, current_user)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ResumeAnalysis.resume_name.ilike(pattern),
                ResumeAnalysis.job_role.ilike(pattern),
            )
        )
    if role and role.strip():
        query = query.filter(ResumeAnalysis.job_role.ilike(f"%{role.strip()}%"))
    if min_score is not None:
        query = query.filter(ResumeAnalysis.ats_score >= min_score)

    if sort == "date_asc":
        query = query.order_by(ResumeAnalysis.created_at.asc())
    elif sort == "score_desc":
        query = query.order_by(ResumeAnalysis.ats_score.desc(), ResumeAnalysis.created_at.desc())
    elif sort == "score_asc":
        query = query.order_by(ResumeAnalysis.ats_score.asc(), ResumeAnalysis.created_at.desc())
    elif sort == "name_asc":
        query = query.order_by(ResumeAnalysis.resume_name.asc())
    else:
        query = query.order_by(ResumeAnalysis.created_at.desc())

    if offset:
        query = query.offset(offset)
    if limit is not None:
        query = query.limit(limit)

    analyses = query.all()
    return [
        {
            "id": a.id,
            "resume_name": a.resume_name,
            "job_role": a.job_role,
            "ats_score": a.ats_score,
            "matched_skills": a.matched_skills or [],
            "missing_skills": a.missing_skills or [],
            "date": a.created_at.isoformat() if a.created_at else None,
        }
        for a in analyses
    ]


@app.get("/analyses/{analysis_id}")
def get_analysis_by_id(
    analysis_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analysis = _get_owned_analysis(db, analysis_id, current_user)
    suggestions = [
        line.strip().lstrip("-").strip()
        for line in (analysis.suggestions or "").split("\n")
        if line.strip()
    ]

    resume_text = ""
    if analysis.file_path and os.path.exists(analysis.file_path):
        resume_text = extract_text_from_file(analysis.file_path, analysis.resume_name or "")

    target_role = analysis.job_role or "Software Engineer"
    if resume_text:
        score, matched, missing, score_breakdown = calculate_ats_score(
            resume_text,
            _default_job_description(target_role),
            selected_role=target_role,
        )
        jd_match = calculate_job_description_match(
            resume_text,
            _default_job_description(target_role),
            selected_role=target_role,
        )
        parsed_sections = extract_resume_sections(resume_text)
        ai_suggestions = generate_smart_suggestions(
            missing, role=target_role, resume_text=resume_text
        )
        matched_skills = matched
        missing_skills = missing
        ats_score = score
    else:
        base = float(analysis.ats_score or 0)
        score_breakdown = {
            "skills": round(base, 2),
            "experience": round(max(0.0, base - 4), 2),
            "projects": round(max(0.0, base - 2), 2),
            "formatting": round(max(0.0, base - 3), 2),
        }
        jd_match = {
            "match_percent": int(base),
            "matched_keywords": [],
            "missing_keywords": [],
            "suggestions": [],
        }
        parsed_sections = {
            "name": "Candidate",
            "skills_extracted": analysis.matched_skills or [],
            "experience_extracted": "Original file unavailable for text preview",
            "projects_extracted": [],
        }
        ai_suggestions = []
        matched_skills = analysis.matched_skills or []
        missing_skills = analysis.missing_skills or []
        ats_score = analysis.ats_score

    return {
        "id": analysis.id,
        "resume_name": analysis.resume_name,
        "job_role": analysis.job_role,
        "ats_score": ats_score,
        "score_disclaimer": SCORE_DISCLAIMER,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "suggestions": suggestions,
        "ai_suggestions": ai_suggestions,
        "score_breakdown": score_breakdown,
        "jd_match": jd_match,
        "parsed_sections": parsed_sections,
        "created_at": analysis.created_at.isoformat() if analysis.created_at else None,
    }


@app.get("/score-history")
def get_score_history(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analyses = _user_analyses_query(db, current_user).order_by(ResumeAnalysis.created_at.asc()).all()
    return [{"name": f"Run {idx + 1}", "score": a.ats_score} for idx, a in enumerate(analyses)]


@app.get("/section-scores")
def get_section_scores(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    latest = _user_analyses_query(db, current_user).order_by(ResumeAnalysis.created_at.desc()).first()
    if not latest:
        return []
    if latest.file_path and os.path.exists(latest.file_path):
        resume_text = extract_text_from_file(latest.file_path, latest.resume_name or "")
        if resume_text:
            _, _, _, breakdown = calculate_ats_score(
                resume_text,
                _default_job_description(latest.job_role or "Software Engineer"),
                selected_role=latest.job_role or "Software Engineer",
            )
            return [{"name": k.title(), "score": v} for k, v in breakdown.items()]
    base = float(latest.ats_score or 0)
    return [{"name": "Overall", "score": base}]


@app.get("/recent-analyses")
def recent_analyses(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return list_analyses(limit=10, db=db, current_user=current_user)


@app.get("/analytics/overview")
def analytics_overview(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = _user_analyses_query(db, current_user)
    total = query.count()
    if total == 0:
        return {"total_resumes": 0, "avg_score": 0.0, "recent_matches": 0}
    scores = [float(a.ats_score or 0) for a in query.all()]
    avg_score = sum(scores) / total
    good_matches = sum(1 for s in scores if s >= 80)
    return {
        "total_resumes": total,
        "avg_score": round(avg_score, 2),
        "recent_matches": good_matches,
    }


@app.get("/analytics/skills")
def analytics_skills(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    skill_counts: dict[str, int] = {}
    for row in _user_analyses_query(db, current_user).all():
        for skill in row.matched_skills or []:
            key = str(skill).strip().lower()
            if key:
                skill_counts[key] = skill_counts.get(key, 0) + 1
    sorted_skills = sorted(skill_counts.items(), key=lambda x: x[1], reverse=True)[:8]
    return [{"name": k.title(), "count": v} for k, v in sorted_skills]


@app.get("/analytics/scores")
def analytics_scores(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    ranges = {"0-50": 0, "50-80": 0, "80+": 0}
    for row in _user_analyses_query(db, current_user).all():
        score = float(row.ats_score or 0)
        if score < 50:
            ranges["0-50"] += 1
        elif score < 80:
            ranges["50-80"] += 1
        else:
            ranges["80+"] += 1
    return [{"name": k, "value": v} for k, v in ranges.items()]


@app.get("/analytics/trend")
def analytics_trend(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    counts_by_date: dict[str, int] = {}
    for row in _user_analyses_query(db, current_user).all():
        if row.created_at:
            date_str = row.created_at.strftime("%Y-%m-%d")
            counts_by_date[date_str] = counts_by_date.get(date_str, 0) + 1
    sorted_dates = sorted(counts_by_date.items(), key=lambda x: x[0])
    return [{"date": k, "count": v} for k, v in sorted_dates]


@app.get("/candidates")
def list_candidates(
    search: Optional[str] = None,
    skills: Optional[str] = None,
    min_score: Optional[int] = None,
    max_score: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = _user_analyses_query(db, current_user)
    if search and search.strip():
        search_lower = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ResumeAnalysis.resume_name.ilike(search_lower),
                ResumeAnalysis.job_role.ilike(search_lower),
            )
        )
    if min_score is not None:
        query = query.filter(ResumeAnalysis.ats_score >= min_score)
    if max_score is not None:
        query = query.filter(ResumeAnalysis.ats_score <= max_score)

    analyses = query.order_by(ResumeAnalysis.created_at.desc()).all()
    if skills:
        skill_list = [s.strip().lower() for s in skills.split(",") if s.strip()]
        if skill_list:
            analyses = [
                a
                for a in analyses
                if any(s in [sk.lower() for sk in (a.matched_skills or [])] for s in skill_list)
            ]

    return [
        {
            "id": a.id,
            "name": (a.resume_name or "Untitled").replace(".pdf", "").replace(".docx", "").replace("_", " ").title(),
            "resume_name": a.resume_name,
            "role": a.job_role,
            "ats_score": a.ats_score,
            "skills": a.matched_skills or [],
            "missing_skills": a.missing_skills or [],
            "suggestions": a.suggestions,
            "status": "High Match" if (a.ats_score or 0) >= 80 else ("Good Match" if (a.ats_score or 0) >= 60 else "Low Match"),
            "date": a.created_at.isoformat() if a.created_at else None,
        }
        for a in analyses
    ]


@app.post("/candidates/match")
def match_candidates(
    job_description: str = Form(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analyses = _user_analyses_query(db, current_user).all()
    results = []
    for a in analyses:
        match_score = float(a.ats_score or 0)
        if job_description and a.matched_skills:
            try:
                candidate_skills_str = " ".join(a.matched_skills)
                vectorizer = TfidfVectorizer(stop_words="english")
                tfidf_matrix = vectorizer.fit_transform([job_description.lower(), candidate_skills_str])
                similarity = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
                semantic_boost = int(similarity * 100)
                match_score = min(100, int((match_score * 0.7) + (semantic_boost * 0.3)))
            except Exception:
                pass
        results.append(
            {
                "id": a.id,
                "name": (a.resume_name or "Untitled").replace(".pdf", "").replace(".docx", "").replace("_", " ").title(),
                "role": a.job_role,
                "match_percentage": int(round(match_score)),
                "skills": a.matched_skills or [],
            }
        )
    results.sort(key=lambda x: x["match_percentage"], reverse=True)
    return results
