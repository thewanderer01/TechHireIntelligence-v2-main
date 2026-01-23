from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Float, Enum
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class JobApplication(Base):
    __tablename__ = "job_applications"

    id = Column(Integer, primary_key=True, index=True)
    
    # Foreign Keys
    job_id = Column(Integer, ForeignKey("job_descriptions.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Status
    status = Column(String(50), default="applied") 
    # expected values: applied, screening, interview_scheduled, interviewed, offer_released, hired, rejected
    
    # Application Details
    cover_letter = Column(Text, nullable=True)
    resume_link = Column(String(500), nullable=True) # Optional direct link if different from profile
    
    # Tracking
    applied_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # AI/System Scoring
    relevance_score = Column(Float, nullable=True) # AI matching score at time of application
    
    # Recruiter Metadata
    recruiter_notes = Column(Text, nullable=True)
    rejection_reason = Column(String(255), nullable=True)

    # Relationships
    job = relationship("JobDescription", back_populates="applications")
    student = relationship("User", back_populates="job_applications")
    interviews = relationship("Interview", back_populates="application", cascade="all, delete-orphan")
    offer = relationship("Offer", back_populates="application", uselist=False, cascade="all, delete-orphan")
