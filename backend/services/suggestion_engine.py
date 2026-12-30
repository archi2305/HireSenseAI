import re
from typing import Dict, List

ROLE_ACTION_TEMPLATES: Dict[str, List[str]] = {
    "Backend Developer": [
        "Add a backend project bullet highlighting {skill} and REST API work, plus real latency or throughput metrics if available.",
        "Include a reliability outcome you actually achieved (uptime, error-rate change, or response-time improvement).",
        "Briefly explain API design decisions, authentication approach, and database modeling choices.",
    ],
    "Frontend Developer": [
        "Highlight a UI feature built with {skill} and include measured performance results (e.g., LCP/CLS) where applicable.",
        "Note accessibility improvements or design-system contributions in shipped work.",
        "Quantify actual user or business impact (e.g., adoption, load time, or defect reduction).",
    ],
    "Full Stack Developer": [
        "Describe an end-to-end feature using {skill} across frontend, API, and database layers.",
        "Include concrete delivery outcomes (feature scope, release cadence, or issue reduction).",
        "Document architecture tradeoffs and scaling decisions from real projects.",
    ],
    "Mobile App Developer": [
        "Describe a mobile feature using {skill} with real crash-rate or startup-time improvements.",
        "Mention offline behavior, API sync strategy, and release quality checks.",
        "Highlight verified app store or user-retention metrics where available.",
    ],
    "Data Analyst": [
        "Include an analysis project using {skill} that informed a real decision or outcome.",
        "Mention dashboard adoption or measurable KPI shifts from your work.",
        "Highlight data cleaning and validation steps that improved reporting reliability.",
    ],
    "Machine Learning Engineer": [
        "Describe an ML project using {skill} with actual baseline vs. final evaluation metrics.",
        "Mention feature engineering choices and model monitoring practices.",
        "Connect model performance to verified product or operational outcomes.",
    ],
    "DevOps Engineer": [
        "Describe a {skill} implementation linked to real deployment speed or reliability improvements.",
        "Include factual operational metrics such as MTTR, deploy frequency, or uptime where applicable.",
        "Highlight infrastructure automation and security hardening work.",
    ],
    "UI/UX Designer": [
        "Reference a {skill} case study with real usability testing findings or iteration outcomes.",
        "Show clear process steps: research insights, wireframes, prototypes, and validated changes.",
        "Quantify verified design impact (task completion, conversion, or satisfaction) where available.",
    ],
    "Cloud Engineer": [
        "Highlight a cloud deployment or migration using {skill} with actual cost or reliability results.",
        "Include incident-response or uptime outcomes from systems you maintained.",
        "Note IaC and automation work that reduced manual operational tasks.",
    ],
    "Software Engineer": [
        "Add concrete evidence of {skill} inside a real project or work experience bullet.",
        "Quantify real performance, quality, or delivery outcomes using accurate metrics.",
        "Explain key design tradeoffs and engineering decisions you actually owned.",
    ],
}


def _dedupe_skills(skills):
    out = []
    seen = set()
    for item in skills or []:
        value = (item or "").strip().lower()
        if value and value not in seen:
            seen.add(value)
            out.append(value)
    return out


def _clean_bullets(text: str) -> List[str]:
    if not text:
        return []
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    bullets = []
    for line in lines:
        stripped = re.sub(r"^[\-\*\u2022]\s*", "", line).strip()
        if "@" in stripped or "linkedin" in stripped.lower() or "github" in stripped.lower():
            continue
        if re.search(r"\+?\d[\d\s\-\(\)]{7,}", stripped):
            continue
        if len(stripped.split()) > 30:
            continue
        if len(stripped.split()) >= 4:
            bullets.append(stripped)
    return bullets[:5]


def improve_bullet_line(bullet: str, context: str = "") -> str:
    """Suggest an ATS-friendly rewrite template without fabricating metrics or experience."""
    raw = (bullet or "").strip().strip(".")
    if not raw:
        return "[Action Verb] [feature/system] using [actual tool/stack], resulting in [verified metric/outcome]."

    cleaned = re.sub(r"^(built|developed|created|worked on|implemented|designed|led)\s+", "", raw, flags=re.I).strip()
    context_hint = (context or "your core stack").strip()
    # Keep existing numbers if the user already provided them; otherwise prompt with a placeholder.
    has_metric = bool(re.search(r"\d+%|\$\d+|\d+\s*(ms|s|sec|min|hr|hrs|hours|days|users|requests|x)", cleaned, flags=re.I))
    if has_metric:
        return f"Developed {cleaned} (context: {context_hint})."
    return (
        f"Developed {cleaned} (stack: {context_hint}), achieving [add verified impact, e.g., latency, error rate, or time saved]."
    )


def generate_suggestions(missing_skills, role: str = "", score_breakdown: Dict[str, float] | None = None):
    deduped = _dedupe_skills(missing_skills)
    role_key = role if role in ROLE_ACTION_TEMPLATES else "Software Engineer"
    templates = ROLE_ACTION_TEMPLATES[role_key]

    dynamic_skill = deduped[0] if deduped else "relevant stack technologies"
    suggestions = [templates[0].format(skill=dynamic_skill), templates[1], templates[2]]

    if score_breakdown:
        weakest = min(score_breakdown, key=lambda key: score_breakdown[key])
        suggestions.append(
            f"Focus next on your {weakest} section — use accurate, quantified achievements to improve estimated ATS compatibility."
        )
    return suggestions[:5]


def generate_smart_suggestions(missing_skills, role: str = "", resume_text: str = ""):
    deduped = _dedupe_skills(missing_skills)
    seed_bullets = _clean_bullets(resume_text)
    if not seed_bullets:
        return []

    smart = []
    for idx, bullet in enumerate(seed_bullets[:3]):
        tip_skill = deduped[idx] if idx < len(deduped) else "relevant tooling"
        smart.append(
            {
                "original": bullet,
                "improved": improve_bullet_line(bullet, context=role or tip_skill),
                "tips": [
                    "Replace placeholders with verified metrics only",
                    "Lead with a strong action verb",
                    f"Only list {tip_skill} if you have hands-on experience with it",
                ],
            }
        )
    return smart
