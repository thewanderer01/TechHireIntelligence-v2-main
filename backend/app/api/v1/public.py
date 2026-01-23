from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from datetime import datetime
import shutil
import os
import uuid

from app.core.database import get_db
from app.models.job_description import JobDescription
from app.models.user import User
from app.models.resume import Resume
from app.models.job_application import JobApplication
from app.services.docx_parser import extract_text_from_docx_bytes

# Assuming we have a resume parser or we use simple text extraction for now
# We'll use the docx_parser we fixed earlier if available, or basic logic

router = APIRouter()

# UPLOAD DIRECTORY
UPLOAD_DIR = "uploads/resumes"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.get("/jobs/{job_id}/apply")
async def get_public_job(
    job_id: int,
    db: Session = Depends(get_db)
):
    """
    Public endpoint to view job details for applying.
    No auth required.
    """
    job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    if job.status != "active":
        raise HTTPException(status_code=400, detail="This job is no longer accepting applications.")
        
    # Return minimal details needed for public view
    return {
        "id": job.id,
        "title": job.job_title,
        "company_id": job.company_id, # In future, fetch company name
        "location": job.location,
        "type": job.job_type,
        "description": job.description,
        "requirements": job.responsibilities, # mapping requirements
        "created_at": job.created_at
    }

@router.post("/jobs/{job_id}/apply")
async def apply_public_job(
    job_id: int,
    name: str = Form(...),
    email: str = Form(...),
    phone: str = Form(None),
    resume: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Public endpoint to submit job application.
    Handles:
    1. Resume Upload
    2. User Creation (if not exists)
    3. Resume Record Creation
    4. Job Application Creation
    """
    try:
        # 1. Validate Job
        job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
        if not job or job.status != "active":
            raise HTTPException(status_code=400, detail="Job not found or closed")
            
        # 2. Check for Duplicate Application
        # First find user by email
        user = db.query(User).filter(User.email == email).first()
        
        if user:
            # User exists, check if already applied
            existing_app = db.query(JobApplication).filter(
                JobApplication.student_id == user.id,
                JobApplication.job_id == job_id
            ).first()
            
            if existing_app:
                raise HTTPException(status_code=400, detail="You have already applied for this job.")
        else:
            # Create new "student" user (Guest)
            temp_password = str(uuid.uuid4()) # In production, hash this
            user = User(
                name=name,
                email=email,
                password=temp_password, # TODO: Hash
                role="student"
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            
        # 3. Handle Resume File
        file_ext = os.path.splitext(resume.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        file_path = os.path.join(UPLOAD_DIR, unique_filename)
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(resume.file, buffer)
            
        # Parse Resume Content (Simple Text Extraction hook)
        parsed_text = ""
        try:
            if file_ext == ".docx":
                 with open(file_path, "rb") as f:
                     file_bytes = f.read()
                 parsed_text = extract_text_from_docx_bytes(file_bytes)
        except Exception as e:
            print(f"Resume parsing failed: {e}")
            
        # 4. Create Resume Record
        # Resume model requires: original_filename, stored_filename, file_path
        new_resume = Resume(
            user_id=user.id,
            original_filename=resume.filename,
            stored_filename=unique_filename,
            file_path=file_path,
            parsed_text=parsed_text,
            # is_primary removed as it does not exist in model
        )
        db.add(new_resume)
        db.commit()
        
        # 5. ATS Score Calculation - DISABLED
        relevance_score = None
        
        # 6. Create Job Application
        new_application = JobApplication(
            job_id=job_id,
            student_id=user.id,
            status="applied",
            recruiter_notes=f"Source: Public Apply Link. Phone: {phone}" if phone else "Source: Public Apply Link",
            resume_link=file_path,
            relevance_score=None
        )
        
        db.add(new_application)
        db.commit()
        db.refresh(new_application)
        
        return {
            "message": "Application submitted successfully!",
            "application_id": new_application.id
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in apply_public_job: {e}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")
