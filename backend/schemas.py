from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    fullname: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    fullname: str
    email: EmailStr
    avatar_url: str | None = None
    company: str | None = None
    job_role: str | None = None
    bio: str | None = None
    email_alerts: bool | None = None
    weekly_reports: bool | None = None
    resume_match_alerts: bool | None = None
    has_openai_api_key: bool = False
    dark_mode: bool | None = None
    accent_color: str | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: str | None = None


class AnalysisResponse(BaseModel):
    id: int
    ats_score: float
    matched_skills: List[str]
    missing_skills: List[str]
    suggestions: str
    created_at: datetime | None = None

    class Config:
        from_attributes = True


class AnalysisUpdate(BaseModel):
    ats_score: float = Field(..., ge=0, le=100)
    matched_skills: List[str]
    missing_skills: List[str]
    suggestions: str


class RenameAnalysisRequest(BaseModel):
    resume_name: str = Field(..., min_length=1, max_length=200)


class SettingsUpdate(BaseModel):
    fullname: Optional[str] = Field(default=None, max_length=120)
    company: Optional[str] = Field(default=None, max_length=120)
    job_role: Optional[str] = Field(default=None, max_length=120)
    email_alerts: Optional[bool] = None
    weekly_reports: Optional[bool] = None
    resume_match_alerts: Optional[bool] = None
    openai_api_key: Optional[str] = None
    dark_mode: Optional[bool] = None
    accent_color: Optional[str] = Field(default=None, max_length=40)
