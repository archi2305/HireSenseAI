"""Lightweight RAG context retrieval and optional Groq API integration for the AI Career Assistant."""

from __future__ import annotations

import logging
import os
from typing import Dict, List, Optional

import httpx
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger("hiresense-rag")

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
DEFAULT_GROQ_MODEL = "llama-3.1-8b-instant"


def chunk_resume_text(text: str, chunk_size: int = 450, overlap: int = 80) -> List[str]:
    clean = " ".join((text or "").split())
    if not clean:
        return []
    chunks: List[str] = []
    start = 0
    length = len(clean)
    while start < length:
        end = min(length, start + chunk_size)
        chunks.append(clean[start:end])
        if end >= length:
            break
        start = max(0, end - overlap)
    return chunks


def retrieve_relevant_chunks(query: str, resume_text: str, top_k: int = 3) -> List[str]:
    chunks = chunk_resume_text(resume_text)
    if not chunks or not (query or "").strip():
        return chunks[:top_k]
    try:
        vectorizer = TfidfVectorizer(stop_words="english")
        matrix = vectorizer.fit_transform([query, *chunks])
        similarities = cosine_similarity(matrix[0:1], matrix[1:])[0]
        ranked_indices = sorted(range(len(chunks)), key=lambda i: similarities[i], reverse=True)
        selected = [chunks[i] for i in ranked_indices[:top_k] if similarities[i] > 0.02]
        return selected or chunks[: min(top_k, len(chunks))]
    except Exception as exc:
        logger.warning("RAG retrieval fallback triggered: %s", exc)
        return chunks[: min(top_k, len(chunks))]


def call_groq_chat(
    message: str,
    retrieved_chunks: List[str],
    role_context: str = "",
    matched_skills: Optional[List[str]] = None,
    missing_skills: Optional[List[str]] = None,
    history: Optional[List[str]] = None,
) -> Dict[str, str] | None:
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not api_key:
        return None

    model = (os.getenv("GROQ_MODEL") or DEFAULT_GROQ_MODEL).strip()
    context_blocks = []
    if role_context:
        context_blocks.append(f"Target role: {role_context}")
    if matched_skills:
        context_blocks.append(f"Matched skills from resume: {', '.join(matched_skills[:15])}")
    if missing_skills:
        context_blocks.append(f"Missing skills vs role benchmark: {', '.join(missing_skills[:12])}")
    if retrieved_chunks:
        context_blocks.append("Retrieved resume excerpts:\n" + "\n---\n".join(retrieved_chunks))
    else:
        context_blocks.append("No resume text is currently attached for this user.")

    system_prompt = (
        "You are HireSense AI, a concise recruitment and resume assistant.\n"
        "Rules:\n"
        "- Ground answers strictly in the provided resume excerpts and skill lists.\n"
        "- Never fabricate qualifications, employers, degrees, certifications, or metrics.\n"
        "- When suggesting bullet rewrites without metrics, use placeholders like [X%].\n"
        "- Note clearly that ATS scores are estimated compatibility scores, not guarantees of selection.\n\n"
        + "\n\n".join(context_blocks)
    )

    messages: List[Dict[str, str]] = [{"role": "system", "content": system_prompt}]
    for idx, entry in enumerate((history or [])[-6:]):
        if not entry or not entry.strip():
            continue
        messages.append({"role": "user" if idx % 2 == 0 else "assistant", "content": entry.strip()[:800]})
    messages.append({"role": "user", "content": message.strip()})

    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.post(
                GROQ_API_URL,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={"model": model, "messages": messages, "temperature": 0.3, "max_tokens": 500},
            )
        if response.status_code == 429:
            return {
                "reply": "The AI provider is currently rate-limited. Please wait a moment and try again.",
                "source": "groq_rate_limited",
            }
        if response.status_code >= 400:
            logger.warning("Groq API error HTTP %s: %s", response.status_code, response.text[:200])
            return None
        data = response.json()
        content = data.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
        if not content:
            return None
        return {"reply": content, "source": "groq"}
    except httpx.TimeoutException:
        logger.warning("Groq API request timed out.")
        return None
    except Exception as exc:
        logger.warning("Groq API call failed: %s", exc)
        return None
