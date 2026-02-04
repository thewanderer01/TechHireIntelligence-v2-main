from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base
import enum

class InterviewType(str, enum.Enum):
    technical = "technical"
    hr = "hr"
    managerial = "managerial"
    coding = "coding"

class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id = Column(Integer, primary_key=True, index=True)
    recruiter_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    job_id = Column(Integer, ForeignKey("job_descriptions.id", ondelete="CASCADE"), nullable=False)
    
    # Denormalized for easier filtering if needed, but primary link is job_id
    # We will fetch job_title from job relationship dynamically or store if needed.
    # Requirement says "Select Job Role". We'll use job_id to link to specific Job Description.
    
    interview_type = Column(String(50), nullable=False) # e.g. technical, hr... matching Enum values
    question_text = Column(Text, nullable=False)
    difficulty = Column(String(20), nullable=True) # Easy, Medium, Hard (mainly for coding)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    recruiter = relationship("User", back_populates="interview_questions")
    job = relationship("JobDescription", back_populates="interview_questions")
