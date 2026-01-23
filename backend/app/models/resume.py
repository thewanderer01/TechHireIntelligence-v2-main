from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, JSON, Float, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    bulk_upload_id = Column(Integer, ForeignKey("bulk_resumes.id"), nullable=True)

    # File Information
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_type = Column(String(100), nullable=True)

    # Extracted Information
    parsed_text = Column(Text, nullable=True)
    extracted_data = Column(JSON, nullable=True)  # Structured extracted data
    
    # Personal Information
    full_name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    phone = Column(String(20), nullable=True)
    
    # Education
    education = Column(JSON, nullable=True)  # List of education records
    cgpa = Column(Float, nullable=True)
    university = Column(String(255), nullable=True)
    branch = Column(String(100), nullable=True)
    passing_year = Column(Integer, nullable=True)
    
    # Experience
    experience = Column(JSON, nullable=True)  # List of experience records
    total_experience = Column(Float, default=0.0)
    
    # Skills
    skills = Column(JSON, nullable=True)  # List of skills
    skill_categories = Column(JSON, nullable=True)
    
    # Projects & Achievements
    projects = Column(JSON, nullable=True)
    certifications = Column(JSON, nullable=True)
    achievements = Column(JSON, nullable=True)
    
    # Analysis
    ats_score = Column(Integer, nullable=True)
    completeness_score = Column(Integer, nullable=True)
    
    # Status
    is_verified = Column(Boolean, default=False)
    verification_notes = Column(Text, nullable=True)
    
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    analyzed_at = Column(DateTime, nullable=True)

    # Relationships
    user = relationship("User", back_populates="resumes")
    bulk_upload = relationship("BulkResume", back_populates="individual_resumes")
    shortlists = relationship("Shortlist", back_populates="resume", cascade="all, delete-orphan")
