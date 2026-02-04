from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Float, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class Shortlist(Base):
    __tablename__ = "shortlists"

    id = Column(Integer, primary_key=True, index=True)
    
    # References
    job_description_id = Column(Integer, ForeignKey("job_descriptions.id"), nullable=False)
    resume_id = Column(Integer, ForeignKey("resumes.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Matching Scores
    skill_match_percentage = Column(Float, nullable=True)
    overall_score = Column(Float, nullable=True)
    ats_score = Column(Integer, nullable=True)
    
    # Eligibility Check
    is_eligible = Column(Boolean, default=True)
    eligibility_notes = Column(Text, nullable=True)
    
    # Status
    status = Column(String(50), default="pending")  # pending, approved, rejected, forwarded, hired
    placement_officer_notes = Column(Text, nullable=True)
    recruiter_feedback = Column(Text, nullable=True)
    
    # Forwarding Details
    forwarded_to_recruiter = Column(Boolean, default=False)
    forwarded_at = Column(DateTime, nullable=True)
    forwarded_company_name = Column(String(255), nullable=True)
    recruiter_viewed = Column(Boolean, default=False)
    recruiter_viewed_at = Column(DateTime, nullable=True)
    placement_confirmed_at = Column(DateTime, nullable=True)
    
    # Timeline
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    job_description = relationship("JobDescription", back_populates="shortlists")
    resume = relationship("Resume", back_populates="shortlists")
    student = relationship("User", foreign_keys=[student_id])
    created_by_user = relationship("User", foreign_keys=[created_by])
