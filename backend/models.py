from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    fullname = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Profile fields
    company = Column(String, nullable=True)
    job_role = Column(String, nullable=True)
    bio = Column(String, nullable=True)
    avatar_url = Column(String, nullable=True)

    # Preferences
    preferred_roles = Column(JSON, default=list)
    preferred_skills = Column(JSON, default=list)

    # Notifications
    email_alerts = Column(Boolean, default=True)
    weekly_reports = Column(Boolean, default=False)
    resume_match_alerts = Column(Boolean, default=True)

    # Settings & Integrations (never returned raw in public responses)
    openai_api_key = Column(String, nullable=True)
    dark_mode = Column(Boolean, default=False)
    accent_color = Column(String, default="lavender")

    analyses = relationship("ResumeAnalysis", back_populates="owner", cascade="all, delete-orphan")


class ResumeAnalysis(Base):
    __tablename__ = "resume_analysis"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=True)
    resume_name = Column(String)
    job_role = Column(String)
    ats_score = Column(Float)
    matched_skills = Column(JSON, default=list)
    missing_skills = Column(JSON, default=list)
    suggestions = Column(String)
    file_path = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="analyses")
