from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Float
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class Offer(Base):
    __tablename__ = "offers"

    id = Column(Integer, primary_key=True, index=True)
    
    # Foreign Keys
    application_id = Column(Integer, ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False, unique=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Offer Details
    annual_salary = Column(String(100), nullable=True) # Stored as string to handle currencies/ranges if needed
    ctc_value = Column(Float, nullable=True) # Numeric for analytics
    joining_date = Column(DateTime, nullable=True)
    expiration_date = Column(DateTime, nullable=True)
    
    # Status
    status = Column(String(50), default="issued") # issued, accepted, rejected, expired, withdrawn
    
    # Content
    offer_letter_link = Column(String(500), nullable=True)
    notes = Column(Text, nullable=True)
    
    # Tracking
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    application = relationship("JobApplication", back_populates="offer")
    recruiter = relationship("User", foreign_keys=[created_by])
