from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class Interview(Base):
    __tablename__ = "interviews"

    id = Column(Integer, primary_key=True, index=True)
    
    # Foreign Keys
    application_id = Column(Integer, ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False)
    recruiter_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Interview Details
    scheduled_at = Column(DateTime, nullable=False)
    duration_minutes = Column(Integer, default=30)
    interview_type = Column(String(50), default="technical") # technical, hr, managerial, coding
    meeting_link = Column(String(500), nullable=True)
    location = Column(String(255), nullable=True) # For offline interviews
    
    # Coding Assessment
    assessment_link = Column(String(500), nullable=True)
    assessment_deadline = Column(DateTime, nullable=True)
    assessment_email_sent_at = Column(DateTime, nullable=True)
    
    # Status
    status = Column(String(50), default="scheduled") # scheduled, completed, cancelled, no_show
    
    # Outcome
    feedback = Column(Text, nullable=True)
    rating = Column(Integer, nullable=True) # 1-5 scale
    
    # Archival
    is_archived = Column(Boolean, default=False)
    
    # Tracking
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    application = relationship("JobApplication", back_populates="interviews")
    recruiter = relationship("User", foreign_keys=[recruiter_id])
