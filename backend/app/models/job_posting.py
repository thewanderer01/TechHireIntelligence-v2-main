from sqlalchemy import Column, Integer, String, Text, ForeignKey, JSON, DateTime, Float
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base


class JobPosting(Base):
    __tablename__ = "job_postings"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    placement_cell_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Job details
    title = Column(String(255), nullable=False)
    job_type = Column(String(50), nullable=True)  # Full-time, Internship, etc.
    location = Column(String(255), nullable=True)
    salary_range = Column(String(100), nullable=True)
    experience_required = Column(String(100), nullable=True)
    
    # Requirements
    description = Column(Text, nullable=True)
    required_skills = Column(JSON, nullable=True)  # List of skills as JSON
    preferred_skills = Column(JSON, nullable=True)
    responsibilities = Column(Text, nullable=True)
    
    # Eligibility criteria
    min_cgpa = Column(Float, nullable=True)
    eligible_branches = Column(JSON, nullable=True)  # List of branches
    passing_year = Column(Integer, nullable=True)
    max_backlogs = Column(Integer, nullable=True)
    
    # Status
    status = Column(String(50), default='draft')  # draft, active, closed, archived
    deadline = Column(DateTime, nullable=True)
    total_openings = Column(Integer, nullable=True)
    filled_openings = Column(Integer, default=0)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    company = relationship("Company", back_populates="job_postings")
    placement_cell = relationship("User")  # Optional, no back_populates needed
    applications = relationship("JobApplication", back_populates="job_posting", cascade="all, delete-orphan")
    shortlists = relationship("Shortlist", back_populates="job_posting", cascade="all, delete-orphan")
    assessments = relationship("Assessment", back_populates="job_posting", cascade="all, delete-orphan")
