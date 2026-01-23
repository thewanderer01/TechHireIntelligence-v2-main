from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class BulkResume(Base):
    __tablename__ = "bulk_resumes"

    id = Column(Integer, primary_key=True, index=True)
    upload_batch_id = Column(String(100), unique=True, index=True)

    # Upload Information
    uploader_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_type = Column(String(100), nullable=True)

    # Processing Status
    status = Column(String(50), default="uploaded")  # uploaded, processing, completed, failed
    total_resumes = Column(Integer, default=0)
    processed_resumes = Column(Integer, default=0)
    failed_resumes = Column(Integer, default=0)

    # Extracted Data Summary
    extracted_data = Column(JSON, nullable=True)  # Summary of extracted resumes

    uploaded_at = Column(DateTime, default=datetime.utcnow)
    processed_at = Column(DateTime, nullable=True)

    # Relationships
    uploader = relationship("User", back_populates="bulk_uploads")
    individual_resumes = relationship(
        "Resume", 
        back_populates="bulk_upload", 
        cascade="all, delete-orphan"
    )
