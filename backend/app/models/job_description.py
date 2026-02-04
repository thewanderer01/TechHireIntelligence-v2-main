from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON, Float
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class JobDescription(Base):
    __tablename__ = "job_descriptions"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    job_title = Column(String(255), nullable=False)
    job_type = Column(String(50), nullable=True)  # full-time, internship, contract
    location = Column(String(100), nullable=True)

    # Requirements
    required_skills = Column(JSON, nullable=True)  # List of skills
    preferred_skills = Column(JSON, nullable=True)

    # Eligibility Criteria
    eligible_branches = Column(JSON, nullable=True)
    min_cgpa = Column(Float, nullable=True)
    passing_year = Column(String(50), nullable=True)
    experience_required = Column(String(50), nullable=True)  # fresher, 0-2 years, etc.

    # Job Details
    description = Column(Text, nullable=True)
    responsibilities = Column(Text, nullable=True)
    benefits = Column(Text, nullable=True)

    # Application Details
    application_deadline = Column(DateTime, nullable=True)
    salary_range = Column(String(100), nullable=True)
    positions_available = Column(Integer, default=1)

    # Status
    status = Column(String(50), default="active")  # active, closed, draft

    created_by = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    company = relationship("Company", back_populates="job_descriptions")
    created_by_user = relationship("User")
    shortlists = relationship("Shortlist", back_populates="job_description", cascade="all, delete-orphan")
    applications = relationship("JobApplication", back_populates="job", cascade="all, delete-orphan")
    interview_questions = relationship("InterviewQuestion", back_populates="job", cascade="all, delete-orphan")
