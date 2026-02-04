from sqlalchemy import Column, Integer, String, DateTime, Enum
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False, default='student')
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # For placement cell members
    college_name = Column(String(255), nullable=True)
    designation = Column(String(100), nullable=True)
    
    # For recruiters
    company_name = Column(String(255), nullable=True)
    company_size = Column(String(50), nullable=True)
    industry = Column(String(100), nullable=True)

    # Relationships
    student_profile = relationship("StudentProfile", back_populates="user", uselist=False)
    resumes = relationship("Resume", back_populates="user")
    companies = relationship("Company", back_populates="recruiter")
    bulk_uploads = relationship("BulkResume", back_populates="uploader")
    
    # Recruiter Module Relationships
    job_applications = relationship("JobApplication", back_populates="student") # For students
    interviews = relationship("Interview", back_populates="recruiter") # For recruiters
    interview_questions = relationship("InterviewQuestion", back_populates="recruiter", cascade="all, delete-orphan")
