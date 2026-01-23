from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
   
    # Academic Information
    branch = Column(String(100), nullable=True)
    semester = Column(String(50), nullable=True)
    college_name = Column(String(255), nullable=True)
    passing_year = Column(Integer, nullable=True)

    # Skills & Career Goals
    skills = Column(String(1000), nullable=True)  # comma-separated or plain text
    target_role = Column(String(100), nullable=True)
    
    # Social / Portfolio Links
    github_url = Column(String(255), nullable=True)
    linkedin_url = Column(String(255), nullable=True)
    portfolio_url = Column(String(255), nullable=True)

    # Timeline
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationship back to User
    user = relationship("User", back_populates="student_profile")
