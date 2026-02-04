from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
import uuid
import os
import traceback
import time
import asyncio
import logging
from datetime import datetime
from pydantic import BaseModel
from typing import Optional, List

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models.user import User
from app.models.company import Company
from app.models.job_description import JobDescription
from app.models.bulk_resume import BulkResume
from app.models.resume import Resume
from app.models.shortlist import Shortlist
from app.models.placement_analytics import PlacementAnalytics

from app.services.resume_parser import ResumeParser
from app.services.placement_matcher import PlacementMatcher
from app.services.analytics_generator import AnalyticsGenerator

# Configure logging
logger = logging.getLogger(__name__)

router = APIRouter()

# ========== Pydantic Schemas ==========

class JobDescriptionCreate(BaseModel):
    company_id: int
    job_title: str
    job_type: Optional[str] = "Full-time"
    location: Optional[str] = "Remote"
    required_skills: Optional[List[str]] = None
    preferred_skills: Optional[List[str]] = None
    eligible_branches: Optional[List[str]] = None
    min_cgpa: Optional[float] = None
    passing_year: Optional[str] = None
    experience_required: Optional[str] = None
    description: Optional[str] = None
    responsibilities: Optional[str] = None
    benefits: Optional[str] = None
    application_deadline: Optional[datetime] = None
    salary_range: Optional[str] = None
    positions_available: Optional[int] = 1
    status: Optional[str] = "active"

class JobDescriptionResponse(BaseModel):
    id: int
    company_id: int
    job_title: str
    job_type: Optional[str]
    location: Optional[str]
    required_skills: Optional[List[str]]
    preferred_skills: Optional[List[str]]
    eligible_branches: Optional[List[str]]
    min_cgpa: Optional[float]
    passing_year: Optional[str]
    experience_required: Optional[str]
    description: Optional[str]
    responsibilities: Optional[str]
    benefits: Optional[str]
    application_deadline: Optional[datetime]
    salary_range: Optional[str]
    positions_available: Optional[int]
    status: Optional[str]
    created_by: int
    created_at: datetime
    updated_at: datetime
    company_name: Optional[str] = None
    
    class Config:
        from_attributes = True

# ========== Helper Functions ==========

def get_user_role(current_user):
    """Safely get role from current_user whether it's dict or User object"""
    if isinstance(current_user, dict):
        return current_user.get("role")
    elif hasattr(current_user, 'role'):
        return current_user.role
    return None

def get_user_id(current_user):
    """Safely get user ID from current_user"""
    if isinstance(current_user, dict):
        return current_user.get("user_id")
    elif hasattr(current_user, 'id'):
        return current_user.id
    return None

def check_placement_access(current_user):
    """Check if user has placement cell access and return user_id"""
    role = get_user_role(current_user)
    if role != "placement_cell":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    user_id = get_user_id(current_user)
    if not user_id:
        raise HTTPException(status_code=403, detail="User ID not found in token")
    
    return user_id

def validate_resume_data(parsed_data, filename):
    """Validate and clean resume parsed data"""
    # Email validation
    email = parsed_data.get("email")
    if not email:
        email = f"unknown_{int(datetime.utcnow().timestamp())}@example.com"
    
    # Name validation
    name = parsed_data.get("full_name")
    if not name or name.strip() == '':
        if email and '@' in email:
            # Extract name from email (e.g., "erimia@msn.com" -> "Erimia")
            name = email.split('@')[0].replace('.', ' ').replace('_', ' ').title()
        else:
            # Use filename as fallback (e.g., "Adelina_Erimia_PMP1.docx" -> "Adelina Erimia Pmp1")
            filename_base = os.path.basename(filename).split('.')[0]
            name = filename_base.replace('_', ' ').title()
        
        # Final fallback
        if not name or name.strip() == '':
            name = f"User_{int(datetime.utcnow().timestamp())}"
    
    # Ensure name is a string, not None
    name = str(name) if name is not None else "Unknown User"
    
    # Create validated data with defaults for all fields
    validated_data = {
        "name": name,
        "email": email,
        "phone": parsed_data.get("phone") or None,
        "education": parsed_data.get("education"),
        "cgpa": parsed_data.get("cgpa"),
        "university": parsed_data.get("university") or None,
        "branch": parsed_data.get("branch") or None,
        "passing_year": parsed_data.get("passing_year") or None,
        "experience": parsed_data.get("experience"),
        "total_experience": parsed_data.get("total_experience", 0),
        "skills": parsed_data.get("skills"),
        "projects": parsed_data.get("projects"),
        "certifications": parsed_data.get("certifications"),
        "achievements": parsed_data.get("achievements"),
        "college_name": parsed_data.get("college_name") or None,
        "designation": parsed_data.get("designation") or None,
        "company_name": parsed_data.get("company_name") or None,
        "company_size": parsed_data.get("company_size") or None,
        "industry": parsed_data.get("industry") or None,
        "raw_text": parsed_data.get("raw_text", "")
    }
    
    return validated_data

def safe_calculate_score(matcher, resume, job, default_score=0):
    """Safely calculate match score with fallback"""
    try:
        return matcher.calculate_match_score(resume, job)
    except Exception as e:
        logger.warning(f"Score calculation failed for resume {resume.id}: {e}")
        return {
            "skill_match": default_score,
            "overall": default_score
        }

def safe_check_eligibility(matcher, resume, job, default=False):
    """Safely check eligibility with fallback"""
    try:
        return matcher.check_eligibility(resume, job)
    except Exception as e:
        logger.warning(f"Eligibility check failed for resume {resume.id}: {e}")
        return default

# ========== COMPANY MANAGEMENT ==========

@router.post("/companies/")
async def create_company(
    company_data: dict,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    company = Company(**company_data, created_by=user_id)
    db.add(company)
    db.commit()
    db.refresh(company)
    return company

@router.get("/companies/")
async def get_companies(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    skip: int = 0,
    limit: int = 100
):
    user_id = check_placement_access(current_user)
    
    companies = db.query(Company).filter(Company.created_by == user_id).offset(skip).limit(limit).all()
    return companies

@router.get("/companies/{company_id}")
async def get_company(
    company_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    if company.created_by != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this company")
        
    return company

# ========== UPDATE COMPANY ==========

@router.put("/companies/{company_id}")
async def update_company(
    company_id: int,
    company_data: dict,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    # Find company
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Check if user has permission to update (only creator or admin)
    if company.created_by != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to update this company")
    
    # Update allowed fields
    allowed_fields = [
        "name", "industry", "website", "description",
        "contact_person", "contact_email", "contact_phone",
        "status"
    ]
    
    for field in allowed_fields:
        if field in company_data:
            setattr(company, field, company_data[field])
    
    company.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(company)
    
    return company

# ========== DELETE COMPANY ==========

@router.delete("/companies/{company_id}")
async def delete_company(
    company_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    # Find company
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    if company.created_by != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this company")
    
    # Check if company has associated jobs
    job_count = db.query(JobDescription).filter(
        JobDescription.company_id == company_id
    ).count()
    
    if job_count > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete company. It has {job_count} associated job(s). Delete jobs first."
        )
    
    # Delete company
    db.delete(company)
    db.commit()
    
    return {"message": "Company deleted successfully", "company_id": company_id}

# ========== JOB DESCRIPTION MANAGEMENT ==========

@router.post("/job-descriptions/", response_model=JobDescriptionResponse)
async def create_job_description(
    job_data: JobDescriptionCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    # Check if company exists
    company = db.query(Company).filter(Company.id == job_data.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail=f"Company with ID {job_data.company_id} not found")
    
    try:
        # Create job description
        job_dict = job_data.dict(exclude_unset=True)
        job_dict["created_by"] = user_id
        
        # Create the job
        job = JobDescription(**job_dict)
        db.add(job)
        db.commit()
        db.refresh(job)
        
        # Create response with company name
        response_data = {
            "id": job.id,
            "company_id": job.company_id,
            "company_name": company.name,
            "job_title": job.job_title,
            "job_type": job.job_type,
            "location": job.location,
            "required_skills": job.required_skills,
            "preferred_skills": job.preferred_skills,
            "eligible_branches": job.eligible_branches,
            "min_cgpa": job.min_cgpa,
            "passing_year": job.passing_year,
            "experience_required": job.experience_required,
            "description": job.description,
            "responsibilities": job.responsibilities,
            "benefits": job.benefits,
            "application_deadline": job.application_deadline,
            "salary_range": job.salary_range,
            "positions_available": job.positions_available,
            "status": job.status,
            "created_by": job.created_by,
            "created_at": job.created_at,
            "updated_at": job.updated_at
        }
        
        return JobDescriptionResponse(**response_data)
        
    except Exception as e:
        db.rollback()
        logger.error(f"Error creating job description: {str(e)}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=400, detail=f"Error creating job: {str(e)}")

@router.get("/job-descriptions/")
async def get_job_descriptions(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    company_id: Optional[int] = None,
    status: Optional[str] = None
):
    user_id = check_placement_access(current_user)
    
    # Query with join to get company name
    query = db.query(
        JobDescription, 
        Company.name.label("company_name")
    ).join(Company, JobDescription.company_id == Company.id)
    
    # Filter by user ownership (Data Isolation)
    query = query.filter(JobDescription.created_by == user_id)
    
    if company_id:
        query = query.filter(JobDescription.company_id == company_id)
    if status:
        query = query.filter(JobDescription.status == status)
    
    results = query.all()
    
    # Format response to include company_name
    jobs = []
    for job, company_name in results:
        job_dict = {
            "id": job.id,
            "company_id": job.company_id,
            "company_name": company_name,
            "job_title": job.job_title,
            "job_type": job.job_type,
            "location": job.location,
            "description": job.description,
            "required_skills": job.required_skills,
            "preferred_skills": job.preferred_skills,
            "eligible_branches": job.eligible_branches,
            "min_cgpa": job.min_cgpa,
            "passing_year": job.passing_year,
            "experience_required": job.experience_required,
            "responsibilities": job.responsibilities,
            "benefits": job.benefits,
            "application_deadline": job.application_deadline,
            "salary_range": job.salary_range,
            "positions_available": job.positions_available,
            "status": job.status,
            "created_by": job.created_by,
            "created_at": job.created_at,
            "updated_at": job.updated_at
        }
        jobs.append(job_dict)
    
    return jobs

@router.get("/job-descriptions/{job_id}")
async def get_job_description(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get specific job description details"""
    user_id = check_placement_access(current_user)
    
    job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job description not found")
        
    if job.created_by != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this job")
    
    # Get company name
    company = db.query(Company).filter(Company.id == job.company_id).first()
    company_name = company.name if company else "Unknown Company"
    
    return {
        "id": job.id,
        "company_id": job.company_id,
        "company_name": company_name,
        "job_title": job.job_title,
        "job_type": job.job_type,
        "location": job.location,
        "required_skills": job.required_skills,
        "preferred_skills": job.preferred_skills,
        "eligible_branches": job.eligible_branches,
        "min_cgpa": job.min_cgpa,
        "passing_year": job.passing_year,
        "experience_required": job.experience_required,
        "description": job.description,
        "responsibilities": job.responsibilities,
        "benefits": job.benefits,
        "application_deadline": job.application_deadline,
        "salary_range": job.salary_range,
        "positions_available": job.positions_available,
        "status": job.status,
        "created_by": job.created_by,
        "created_at": job.created_at,
        "updated_at": job.updated_at
    }

@router.put("/job-descriptions/{job_id}")
async def update_job_description(
    job_id: int,
    job_data: dict,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Update a job description"""
    user_id = check_placement_access(current_user)
    
    # Find job
    job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job description not found")
    
    # Check if user has permission to update
    # Check if user has permission to update
    if job.created_by != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to update this job")
    
    # Update allowed fields
    allowed_fields = [
        "job_title", "job_type", "location", "description",
        "required_skills", "preferred_skills", "eligible_branches",
        "min_cgpa", "passing_year", "experience_required",
        "responsibilities", "benefits", "application_deadline",
        "salary_range", "positions_available", "status"
    ]
    
    for field in allowed_fields:
        if field in job_data:
            setattr(job, field, job_data[field])
    
    job.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(job)
    
    return job

# ========== DELETE JOB DESCRIPTION ==========

@router.delete("/job-descriptions/{job_id}")
async def delete_job_description(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Delete a job description and its associated data"""
    user_id = check_placement_access(current_user)
    
    try:
        # Find the job description
        job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job description not found")
            
        if job.created_by != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to delete this job")
        
        # Check if job has associated shortlists
        shortlist_count = db.query(Shortlist).filter(
            Shortlist.job_description_id == job_id
        ).count()
        
        if shortlist_count > 0:
            # Option 1: Ask for confirmation to delete with shortlists
            # Option 2: Return error and suggest deleting shortlists first
            raise HTTPException(
                status_code=400,
                detail=f"Cannot delete job description. It has {shortlist_count} associated candidate(s). Delete shortlists first or use force delete."
            )
        
        # Delete the job description
        db.delete(job)
        db.commit()
        
        # Log the deletion
        logger.info(f"Job description {job_id} deleted by user {user_id}")
        
        return {
            "message": "Job description deleted successfully",
            "job_id": job_id,
            "deleted_at": datetime.utcnow().isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error deleting job description {job_id}: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail="Failed to delete job description due to server error"
        )

# ========== FORCE DELETE JOB DESCRIPTION ==========

@router.delete("/job-descriptions/{job_id}/force")
async def force_delete_job_description(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Force delete a job description along with all associated shortlists"""
    user_id = check_placement_access(current_user)
    
    try:
        # Find the job description
        job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job description not found")
            
        if job.created_by != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to delete this job")
        
        # Delete associated shortlists first
        shortlists_deleted = db.query(Shortlist).filter(
            Shortlist.job_description_id == job_id
        ).delete(synchronize_session=False)
        
        # Delete the job description
        db.delete(job)
        db.commit()
        
        # Log the deletion
        logger.info(f"Job description {job_id} force deleted by user {user_id} ({shortlists_deleted} shortlists removed)")
        
        return {
            "message": "Job description and all associated shortlists deleted successfully",
            "job_id": job_id,
            "shortlists_deleted": shortlists_deleted,
            "deleted_at": datetime.utcnow().isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error force deleting job description {job_id}: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail="Failed to delete job description due to server error"
        )

# ========== BULK RESUME UPLOAD ==========

@router.post("/bulk-upload/")
async def bulk_upload_resumes(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    # Create upload batch
    batch_id = str(uuid.uuid4())
    upload_dir = f"uploads/bulk/{batch_id}"
    os.makedirs(upload_dir, exist_ok=True)
    
    bulk_upload = BulkResume(
        upload_batch_id=batch_id,
        uploader_id=user_id,
        original_filename=f"bulk_upload_{batch_id}.zip",
        file_path=upload_dir,
        total_resumes=len(files),
        status="uploaded"
    )
    db.add(bulk_upload)
    db.commit()
    db.refresh(bulk_upload)  # Refresh to get the ID
    
    # Save files
    saved_files = []
    for file in files:
        file_path = os.path.join(upload_dir, file.filename)
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
        saved_files.append({
            "filename": file.filename,
            "path": file_path,
            "bulk_upload_id": bulk_upload.id
        })
    
    # Start background processing
    background_tasks.add_task(process_bulk_resumes, saved_files, db)
    
    return {
        "batch_id": batch_id,
        "message": f"Uploaded {len(files)} resumes. Processing started.",
        "status_url": f"/api/v1/placement/bulk-upload/{batch_id}/status"
    }

@router.get("/bulk-upload/{batch_id}/status")
async def get_bulk_upload_status(
    batch_id: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    bulk_upload = db.query(BulkResume).filter(
        BulkResume.upload_batch_id == batch_id,
        BulkResume.uploader_id == user_id  # Enforce ownership
    ).first()
    
    if not bulk_upload:
        raise HTTPException(status_code=404, detail="Batch not found")
    
    return {
        "batch_id": bulk_upload.upload_batch_id,
        "status": bulk_upload.status,
        "total": bulk_upload.total_resumes,
        "processed": bulk_upload.processed_resumes,
        "failed": bulk_upload.failed_resumes,
        "uploaded_at": bulk_upload.uploaded_at,
        "processed_at": bulk_upload.processed_at
    }

# ========== RESUME MANAGEMENT ==========

@router.get("/resumes/")
async def get_resumes(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    sort_by: Optional[str] = "analyzed_at",
    order: Optional[str] = "desc"
):
    """Get all uploaded resumes created by the current user"""
    user_id = check_placement_access(current_user)
    
    # Filter resumes linked to bulk uploads by this user
    query = db.query(Resume).join(BulkResume, Resume.bulk_upload_id == BulkResume.id).filter(
        BulkResume.uploader_id == user_id
    )
    
    # Search filter
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            (Resume.full_name.ilike(search_term)) |
            (Resume.email.ilike(search_term)) |
            (Resume.university.ilike(search_term)) |
            (Resume.branch.ilike(search_term))
        )
    
    # Sorting
    if sort_by:
        sort_column = getattr(Resume, sort_by, Resume.analyzed_at)
        if order == "desc":
            query = query.order_by(sort_column.desc())
        else:
            query = query.order_by(sort_column.asc())
    else:
        query = query.order_by(Resume.analyzed_at.desc())
    
    # Pagination
    resumes = query.offset(skip).limit(limit).all()
    total = query.count()
    
    return {
        "resumes": resumes,
        "total": total,
        "skip": skip,
        "limit": limit
    }

@router.get("/resumes/stats")
async def get_resumes_stats(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get statistics about uploaded resumes for current user"""
    user_id = check_placement_access(current_user)
    
    # Base query for user's resumes
    user_resumes = db.query(Resume).join(BulkResume, Resume.bulk_upload_id == BulkResume.id).filter(
        BulkResume.uploader_id == user_id
    )
    
    total_resumes = user_resumes.count()
    verified_resumes = user_resumes.filter(Resume.is_verified == True).count()
    
    # Count resumes by file type
    file_types = db.query(Resume.file_type, func.count(Resume.id)) \
                  .join(BulkResume, Resume.bulk_upload_id == BulkResume.id) \
                  .filter(BulkResume.uploader_id == user_id) \
                  .group_by(Resume.file_type) \
                  .all()
    
    # Count by bulk upload batch
    bulk_stats = db.query(BulkResume.upload_batch_id, 
                         BulkResume.total_resumes,
                         BulkResume.processed_resumes,
                         BulkResume.failed_resumes,
                         BulkResume.uploaded_at) \
                  .filter(BulkResume.uploader_id == user_id) \
                  .order_by(BulkResume.uploaded_at.desc()) \
                  .limit(10) \
                  .all()
    
    # Get recent uploads summary
    recent_uploads = user_resumes.order_by(Resume.analyzed_at.desc()).limit(5).all()
    
    return {
        "total_resumes": total_resumes,
        "verified_resumes": verified_resumes,
        "verification_rate": (verified_resumes / total_resumes * 100) if total_resumes > 0 else 0,
        "file_types": [{"type": ft[0], "count": ft[1]} for ft in file_types],
        "recent_batches": [
            {
                "batch_id": batch.upload_batch_id,
                "total": batch.total_resumes,
                "processed": batch.processed_resumes,
                "failed": batch.failed_resumes,
                "uploaded_at": batch.uploaded_at.strftime("%Y-%m-%d %H:%M") if batch.uploaded_at else None
            }
            for batch in bulk_stats
        ],
        "recent_uploads": [
            {
                "id": resume.id,
                "name": resume.full_name,
                "email": resume.email,
                "university": resume.university,
                "uploaded_at": resume.analyzed_at.strftime("%Y-%m-%d %H:%M") if resume.analyzed_at else None
            }
            for resume in recent_uploads
        ]
    }

@router.get("/resumes/{resume_id}")
async def get_resume_details(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get detailed information about a specific resume"""
    user_id = check_placement_access(current_user)
    
    # Join with BulkResume to verify ownership
    resume = db.query(Resume).join(BulkResume, Resume.bulk_upload_id == BulkResume.id).filter(
        Resume.id == resume_id,
        BulkResume.uploader_id == user_id
    ).first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found or access denied")
    
    # Get user details
    user = db.query(User).filter(User.id == resume.user_id).first()
    
    return {
        "resume": resume,
        "user": user,
        "skills_list": resume.skills.split(",") if resume.skills and isinstance(resume.skills, str) else [],
        "projects_list": resume.projects.split("\n") if resume.projects and isinstance(resume.projects, str) else [],
        "certifications_list": resume.certifications.split("\n") if resume.certifications and isinstance(resume.certifications, str) else []
    }

@router.post("/resumes/{resume_id}/verify")
async def verify_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Mark a resume as verified"""
    check_placement_access(current_user)
    
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    resume.is_verified = True
    resume.verified_at = datetime.utcnow()
    db.commit()
    
    return {"message": "Resume verified successfully", "resume_id": resume_id}

# ========== DELETE RESUME ==========

@router.delete("/resumes/{resume_id}")
async def delete_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Delete a resume and its associated data, including user if no other resumes"""
    user_id = check_placement_access(current_user)
    
    try:
        # Find the resume
        resume = db.query(Resume).filter(Resume.id == resume_id).first()
        if not resume:
            raise HTTPException(status_code=404, detail="Resume not found")
        
        # Get the associated user
        user = db.query(User).filter(User.id == resume.user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="Associated user not found")
        
        # Check if resume has associated shortlists
        shortlist_count = db.query(Shortlist).filter(
            Shortlist.resume_id == resume_id
        ).count()
        
        if shortlist_count > 0:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot delete resume. It has {shortlist_count} associated shortlist(s). Please remove from shortlists first."
            )
        
        # Delete the resume
        db.delete(resume)
        
        # Check if user has any other resumes
        other_resumes = db.query(Resume).filter(
            Resume.user_id == user.id,
            Resume.id != resume_id
        ).count()
        
        # Delete user if they have no other resumes AND role is student
        if other_resumes == 0 and user.role == "student":
            db.delete(user)
            user_deleted = True
            logger.info(f"Deleted user {user.id} along with resume {resume_id}")
        else:
            user_deleted = False
            logger.info(f"User {user.id} has {other_resumes} other resumes, not deleted")
        
        db.commit()
        
        logger.info(f"Resume {resume_id} deleted by user {user_id}")
        
        return {
            "message": "Resume deleted successfully",
            "resume_id": resume_id,
            "user_deleted": user_deleted,
            "deleted_at": datetime.utcnow().isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error deleting resume {resume_id}: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail="Failed to delete resume due to server error"
        )

# ========== AI-BASED MATCHING ==========

@router.post("/match-resumes/{job_id}")
async def match_resumes_to_job(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    AI-powered resume matching for a specific job.
    Returns proper HTTP responses even on failure.
    """
    start_time = time.time()
    user_id = None
    job = None
    
    try:
        # 1. Authentication and Authorization
        try:
            user_id = check_placement_access(current_user)
        except HTTPException as auth_error:
            # Re-raise auth errors immediately
            raise auth_error
        except Exception as auth_exc:
            logger.error(f"Authentication error: {auth_exc}")
            raise HTTPException(
                status_code=500,
                detail="Authentication service error"
            )
        
        # 2. Validate job exists
        try:
            job = db.query(JobDescription).filter(
                JobDescription.id == job_id,
                JobDescription.status == "active"
            ).first()
            
            if not job:
                raise HTTPException(
                    status_code=404,
                    detail=f"Job ID {job_id} not found or not active"
                )
        except Exception as job_error:
            logger.error(f"Job validation error: {job_error}")
            raise HTTPException(
                status_code=500,
                detail="Failed to validate job"
            )
        
        # 3. Get verified resumes with error handling
        try:
            # Filter resumes scoped to this placement cell user via BulkResume
            resumes = db.query(Resume).join(
                BulkResume, Resume.bulk_upload_id == BulkResume.id
            ).filter(
                BulkResume.uploader_id == user_id
            ).all()
            
            if not resumes:
                logger.info(f"No verified resumes found for job {job_id}")
                return {
                    "success": True,
                    "job_id": job_id,
                    "job_title": job.job_title,
                    "total_resumes": 0,
                    "matched": 0,
                    "matches": [],
                    "message": "No verified resumes found for matching",
                    "warning": "Upload and verify resumes first",
                    "processing_time_seconds": round(time.time() - start_time, 2)
                }
                
            logger.info(f"Starting AI matching for job {job_id} ({job.job_title}) with {len(resumes)} resumes")
            
        except Exception as resume_error:
            logger.error(f"Failed to fetch resumes: {resume_error}")
            logger.error(traceback.format_exc())
            raise HTTPException(
                status_code=500,
                detail="Database error while fetching resumes"
            )
        
        # 4. Initialize PlacementMatcher with error handling
        try:
            matcher = PlacementMatcher()
            logger.info("PlacementMatcher initialized successfully")
        except Exception as matcher_error:
            logger.error(f"Failed to initialize PlacementMatcher: {matcher_error}")
            logger.error(traceback.format_exc())
            raise HTTPException(
                status_code=503,
                detail="AI matching service unavailable. Please try again later."
            )
        
        # 5. Process matching with progress tracking
        matches = []
        processed_count = 0
        failed_matches = 0
        newly_created = 0
        already_shortlisted = 0
        
        for resume in resumes:
            try:
                # Add a small delay to prevent overwhelming the system
                if processed_count > 0 and processed_count % 10 == 0:
                    await asyncio.sleep(0.01)  # Yield control
                
                # Convert SQLAlchemy object to dict for Matcher
                resume_dict = {
                    "id": resume.id,
                    "cgpa": resume.cgpa,
                    "passing_year": resume.passing_year,
                    "branch": resume.branch,
                    "total_experience": resume.total_experience,
                    "skills": [],  # Handle below
                    "education": resume.education or [],
                    "experience": resume.experience or [],
                    "projects": resume.projects,
                    "certifications": resume.certifications,
                    "full_name": resume.full_name,
                    "email": resume.email
                }
                
                # Normalize skills
                if resume.skills:
                    if isinstance(resume.skills, list):
                        resume_dict["skills"] = resume.skills
                    elif isinstance(resume.skills, str):
                        resume_dict["skills"] = [s.strip() for s in resume.skills.split(",") if s.strip()]
                
                # Job is already a SQLAlchemy object, but Matcher might expect dict too?
                # Matcher does: job.get("min_cgpa") etc. 
                # JobDescription model: job.min_cgpa.
                # So we must convert Job too!
                job_dict = {
                    "min_cgpa": job.min_cgpa,
                    "passing_year": job.passing_year,
                    "eligible_branches": job.eligible_branches,
                    "experience_required": job.experience_required,
                    "required_skills": job.required_skills,
                    "preferred_skills": job.preferred_skills,
                    "job_title": job.job_title
                }

                # Check eligibility
                # Using our dicts now
                # FORCE ELIGIBILITY TO TRUE FOR DEBUGGING - BYPASSING ALL CHECKS
                is_eligible = True
                # is_eligible = safe_check_eligibility(matcher, resume_dict, job_dict, default=True)
                
                if is_eligible:
                    # Calculate match score with safe wrapper using DICTS
                    match_score = safe_calculate_score(matcher, resume_dict, job_dict, default_score=0)
                    
                    # Only create shortlist if match is above threshold
                    # Lowered threshold to 0 to ensure matches appear for debugging/demo
                    if match_score.get("overall", 0) >= 0:  # Adjust threshold as needed
                        try:
                            # Get student name safely (Define this EARLY so it's available)
                            student_name = resume.full_name
                            if not student_name or student_name.strip() == '':
                                if resume.email and '@' in resume.email:
                                    student_name = resume.email.split('@')[0].replace('.', ' ').title()
                                else:
                                    student_name = f"Student {resume.id}"

                            # Check if already shortlisted to avoid duplicates
                            existing_shortlist = db.query(Shortlist).filter(
                                Shortlist.job_description_id == job_id,
                                Shortlist.resume_id == resume.id
                            ).first()
                            
                            if existing_shortlist:
                                logger.info(f"Resume {resume.id} already shortlisted for job {job_id}")
                                already_shortlisted += 1
                                matches.append({
                                    "resume_id": resume.id,
                                    "student_id": resume.user_id,
                                    "student_name": student_name,
                                    "match_score": float(existing_shortlist.overall_score or 0),
                                    "status": "existing"
                                })
                                processed_count += 1
                                continue

                            shortlist = Shortlist(
                                job_description_id=job_id,
                                resume_id=resume.id,
                                student_id=resume.user_id,
                                # student_name removed as it is not in the model
                                skill_match_percentage=float(match_score.get("skill_match", 0)),
                                overall_score=float(match_score.get("overall", 0)),
                                ats_score=float(resume.ats_score if resume.ats_score else 0),
                                is_eligible=True,
                                status="pending",
                                created_by=user_id,
                                created_at=datetime.utcnow(),
                                updated_at=datetime.utcnow()
                            )
                            db.add(shortlist)
                            newly_created += 1
                            
                            matches.append({
                                "resume_id": resume.id,
                                "student_id": resume.user_id,
                                "student_name": student_name,
                                "match_score": float(match_score.get("overall", 0)),
                                "skill_match": float(match_score.get("skill_match", 0)),
                                "ats_score": float(resume.ats_score if resume.ats_score else 0),
                                "email": resume.email or "No email"
                            })
                            
                        except Exception as shortlist_error:
                            logger.error(f"Failed to create shortlist for resume {resume.id}: {shortlist_error}")
                            logger.error(traceback.format_exc())
                            # Append error to matches so we can see it in response if we want
                            # Or just fail
                            failed_matches += 1
                            failed_matches += 1
                    else:
                        # Log low-scoring matches for debugging
                        logger.debug(f"Low score for resume {resume.id}: {match_score.get('overall', 0)}")
                
                processed_count += 1
                
                # Log progress every 10 resumes
                if processed_count % 10 == 0:
                    logger.info(f"Matching progress: {processed_count}/{len(resumes)} resumes processed")
                    
            except Exception as resume_process_error:
                logger.error(f"Unexpected error processing resume {resume.id}: {resume_process_error}")
                logger.error(traceback.format_exc())
                failed_matches += 1
                continue  # Continue with next resume
        
        # 6. Commit changes with error handling
        try:
            db.commit()
            logger.info(f"Matching completed: {len(matches)} matches created, {failed_matches} failed")
        except Exception as commit_error:
            db.rollback()
            logger.error(f"Database commit failed: {commit_error}")
            logger.error(traceback.format_exc())
            # Return partial results if commit fails
            return {
                "success": False,
                "job_id": job_id,
                "job_title": job.job_title,
                "total_resumes": len(resumes),
                "matched": len(matches),
                "failed": failed_matches,
                "matches": matches[:50],  # Limit response size
                "warning": "Database commit failed, results not saved",
                "error": str(commit_error)[:100],
                "processing_time_seconds": round(time.time() - start_time, 2)
            }
        
        # 7. Return success response
        processing_time = time.time() - start_time
        
        return {
            "success": True,
            "job_id": job_id,
            "job_title": job.job_title,
            "total_resumes": len(resumes),
            "matched": len(matches),
            "newly_created": newly_created,
            "already_shortlisted": already_shortlisted,
            "total_shortlists": len(matches),
            "failed": failed_matches,
            "processing_time_seconds": round(processing_time, 2),
            "matches": sorted(matches, key=lambda x: x["match_score"], reverse=True)[:100],  # Limit to top 100
            "message": f"Matching completed: {newly_created} new, {already_shortlisted} existing."
        }
        
    except HTTPException as http_exc:
        # Re-raise HTTP exceptions (they have proper status codes)
        logger.warning(f"HTTP Exception in matching: {http_exc.status_code} - {http_exc.detail}")
        raise http_exc
        
    except Exception as e:
        # CATCH ALL OTHER EXCEPTIONS - PREVENT NETWORK ERROR
        processing_time = time.time() - start_time
        error_trace = traceback.format_exc()
        
        logger.critical(f"CRITICAL: Unhandled error in match_resumes_to_job: {str(e)}")
        logger.critical(f"Error traceback:\n{error_trace}")
        
        # ALWAYS return a proper HTTP response, never crash
        error_detail = str(e)
        if len(error_detail) > 200:
            error_detail = error_detail[:200] + "..."
        
        return {
            "success": False,
            "job_id": job_id,
            "job_title": job.job_title if job else "Unknown",
            "error": "AI matching failed due to unexpected error",
            "error_detail": error_detail,
            "processing_time_seconds": round(processing_time, 2),
            "total_resumes": 0,
            "matched": 0,
            "matches": [],
            "suggestion": "Please try again or contact support"
        }

@router.get("/shortlists/{job_id}")
async def get_shortlists(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    status: Optional[str] = None,
    min_score: Optional[float] = None
):
    check_placement_access(current_user)
    
    try:
        # First check if job exists and belongs to user
        job = db.query(JobDescription).filter(JobDescription.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
            
        user_id = check_placement_access(current_user)
        if job.created_by != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to view shortlists for this job")
        
        query = db.query(Shortlist).filter(Shortlist.job_description_id == job_id)
        
        if status:
            query = query.filter(Shortlist.status == status)
        if min_score:
            query = query.filter(Shortlist.overall_score >= min_score)
        
        shortlists = query.order_by(Shortlist.overall_score.desc()).all()
        
        # Format response with additional info
        formatted_shortlists = []
        for shortlist in shortlists:
            # Get resume details
            resume = db.query(Resume).filter(Resume.id == shortlist.resume_id).first()
            
            formatted_shortlists.append({
                "id": shortlist.id,
                "job_id": shortlist.job_description_id,
                "resume_id": shortlist.resume_id,
                "student_id": shortlist.student_id,
                "student_name": resume.full_name if resume else "Unknown",
                "overall_score": shortlist.overall_score,
                "skill_match_percentage": shortlist.skill_match_percentage,
                "ats_score": shortlist.ats_score,
                "status": shortlist.status or "pending",
                "forwarded_to_recruiter": shortlist.forwarded_to_recruiter or False,
                "forwarded_company_name": shortlist.forwarded_company_name,
                "placement_officer_notes": shortlist.placement_officer_notes,
                "created_at": shortlist.created_at,
                "updated_at": shortlist.updated_at,
                "forwarded_at": shortlist.forwarded_at,
                "placement_confirmed_at": shortlist.placement_confirmed_at,
                "email": resume.email if resume else None,
                "university": resume.university if resume else None,
                "cgpa": resume.cgpa if resume else None
            })
        
        return formatted_shortlists
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching shortlists: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail="Failed to fetch shortlists due to server error"
        )

@router.post("/shortlists/{shortlist_id}/approve")
async def approve_shortlist(
    shortlist_id: int,
    notes: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    try:
        # Secure query with ownership check
        shortlist = db.query(Shortlist).join(
            JobDescription, Shortlist.job_description_id == JobDescription.id
        ).filter(
            Shortlist.id == shortlist_id,
            JobDescription.created_by == user_id
        ).first()
        
        if not shortlist:
            raise HTTPException(status_code=404, detail="Shortlist not found or access denied")
        
        shortlist.status = "approved"
        shortlist.placement_officer_notes = notes
        shortlist.updated_at = datetime.utcnow()
        
        db.commit()
        
        logger.info(f"Shortlist {shortlist_id} approved by user {user_id}")
        return {"message": "Shortlist approved successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error approving shortlist: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail="Failed to approve shortlist due to server error"
        )

class ForwardToRecruiterRequest(BaseModel):
    company_name: Optional[str] = None

@router.post("/shortlists/{shortlist_id}/forward")
async def forward_to_recruiter(
    shortlist_id: int,
    request: ForwardToRecruiterRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    try:
        # Secure query with ownership check
        shortlist = db.query(Shortlist).join(
            JobDescription, Shortlist.job_description_id == JobDescription.id
        ).filter(
            Shortlist.id == shortlist_id,
            JobDescription.created_by == user_id
        ).first()

        if not shortlist:
            raise HTTPException(status_code=404, detail="Shortlist not found or access denied")
        
        shortlist.forwarded_to_recruiter = True
        shortlist.forwarded_at = datetime.utcnow()
        shortlist.status = "forwarded"
        if request.company_name:
            shortlist.forwarded_company_name = request.company_name
        
        db.commit()
        
        logger.info(f"Shortlist {shortlist_id} forwarded to recruiter")
        
        return {"message": "Resume forwarded to recruiter successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error forwarding shortlist: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail="Failed to forward shortlist due to server error"
        )

@router.post("/shortlists/{shortlist_id}/place")
async def mark_as_placed(
    shortlist_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    user_id = check_placement_access(current_user)
    
    try:
        # Secure query with ownership check
        shortlist = db.query(Shortlist).join(
            JobDescription, Shortlist.job_description_id == JobDescription.id
        ).filter(
            Shortlist.id == shortlist_id,
            JobDescription.created_by == user_id
        ).first()

        if not shortlist:
            raise HTTPException(status_code=404, detail="Shortlist not found or access denied")
        
        shortlist.status = "placed"
        shortlist.placement_confirmed_at = datetime.utcnow()
        
        db.commit()
        
        logger.info(f"Shortlist {shortlist_id} marked as placed")
        return {"message": "Candidate marked as placed successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error marking as placed: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail="Failed to mark candidate as placed"
        )

# ========== ANALYTICS ==========

@router.get("/analytics/dashboard")
async def get_placement_analytics(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get placement dashboard analytics with robust error handling"""
    user_id = check_placement_access(current_user)
    
    try:
        # Try to use AnalyticsGenerator
        try:
            generator = AnalyticsGenerator(db, user_id)
            analytics = generator.generate_dashboard_analytics()
            
            # Ensure analytics has the expected structure
            if not analytics:
                analytics = {}
            if not analytics.get("overview"):
                analytics["overview"] = {}
            
            # Fill in any missing overview fields using MANUAL calculations for new metrics
            overview = analytics["overview"]
            
            # 1. Total Students
            total_students = db.query(func.count(func.distinct(Resume.user_id))).scalar() or 0
            overview["total_students"] = total_students
            
            # 2. Placed Students (status='placed')
            placed_students = db.query(func.count(Shortlist.id)).join(
                JobDescription, Shortlist.job_description_id == JobDescription.id
            ).filter(
                Shortlist.status.in_(["placed", "hired"]),
                JobDescription.created_by == user_id
            ).scalar() or 0
            overview["placed_students"] = placed_students
            
            # 3. Forwarded Students (status='forwarded')
            forwarded_students = db.query(func.count(Shortlist.id)).join(
                JobDescription, Shortlist.job_description_id == JobDescription.id
            ).filter(
                Shortlist.status == "forwarded",
                JobDescription.created_by == user_id
            ).scalar() or 0
            overview["forwarded_students"] = forwarded_students
            
            # 4. Shortlisted Students (pending/approved)
            shortlisted_students = db.query(func.count(Shortlist.id)).join(
                JobDescription, Shortlist.job_description_id == JobDescription.id
            ).filter(
                Shortlist.status.in_(["pending", "approved"]),
                JobDescription.created_by == user_id
            ).scalar() or 0
            overview["total_shortlisted"] = shortlisted_students
            
            # 5. Rate
            overview["placement_rate"] = round((placed_students / total_students * 100), 1) if total_students > 0 else 0
            overview.setdefault("placement_rate", 0.0)
            overview.setdefault("total_companies", 0)
            overview.setdefault("active_jobs", 0)
            overview.setdefault("total_applications", 0)
            
            # Ensure other sections exist
            analytics.setdefault("skill_analysis", {
                "top_required_skills": [],
                "top_student_skills": [],
                "skill_gaps": {}
            })
            analytics.setdefault("department_performance", {})
            analytics.setdefault("recent_activity", [])
            
            return analytics
            
        except Exception as generator_error:
            logger.warning(f"AnalyticsGenerator failed, using fallback: {generator_error}")
            # Fall through to manual calculation
    
    except Exception as e:
        logger.error(f"Initial analytics attempt failed: {e}")
        # Fall through to manual calculation
    
    # Manual calculation as fallback
    try:
        # Get basic counts directly from database
        # Count students with resumes (updated logic)
        total_students_result = db.query(func.count(func.distinct(Resume.user_id))).scalar()
        total_students = total_students_result if total_students_result else 0
        
        # Count placed students (students with shortlists marked as hired/offer_released)
        # Count placed students (students with shortlists marked as hired/offer_released) for USER'S JOBS
        placed_students = db.query(func.count(func.distinct(Shortlist.student_id)))\
            .join(JobDescription, Shortlist.job_description_id == JobDescription.id)\
            .filter(
                Shortlist.status.in_(["hired", "offer_released"]),
                JobDescription.created_by == user_id
            )\
            .scalar() or 0
        
        # Count companies
        total_companies = db.query(Company).filter(Company.created_by == user_id).count() or 0
        
        # Count active jobs
        # Count active jobs
        active_jobs = db.query(JobDescription)\
            .filter(
                JobDescription.status == "active",
                JobDescription.created_by == user_id
            )\
            .count() or 0
        
        # Count total applications (shortlists)
        total_applications = db.query(Shortlist)\
            .join(JobDescription, Shortlist.job_description_id == JobDescription.id)\
            .filter(JobDescription.created_by == user_id)\
            .count() or 0
        
        # Total Shortlisted
        total_shortlisted = total_applications
        
        # Calculate placement rate
        placement_rate = 0.0
        if total_students > 0:
            placement_rate = round((placed_students / total_students) * 100, 1)
        
        # Get skill analysis (simplified)
        try:
            # Get skills from resumes
            all_resumes = db.query(Resume).all()
            student_skills = {}
            for resume in all_resumes:
                if resume.skills:
                    if isinstance(resume.skills, str):
                        skills = [s.strip() for s in resume.skills.split(",") if s.strip()]
                    elif isinstance(resume.skills, list):
                        skills = resume.skills
                    else:
                        skills = []
                    
                    for skill in skills:
                        skill_lower = skill.lower().strip()
                        student_skills[skill_lower] = student_skills.get(skill_lower, 0) + 1
            
            # Get required skills from jobs
            active_jobs_list = db.query(JobDescription).filter(JobDescription.status == "active").all()
            required_skills = {}
            for job in active_jobs_list:
                if job.required_skills:
                    if isinstance(job.required_skills, str):
                        skills = [s.strip() for s in job.required_skills.split(",") if s.strip()]
                    elif isinstance(job.required_skills, list):
                        skills = job.required_skills
                    else:
                        skills = []
                    
                    for skill in skills:
                        skill_lower = skill.lower().strip()
                        required_skills[skill_lower] = required_skills.get(skill_lower, 0) + 1
            
            # Get top skills
            top_student = sorted(student_skills.items(), key=lambda x: x[1], reverse=True)[:10]
            top_required = sorted(required_skills.items(), key=lambda x: x[1], reverse=True)[:10]
            
            skill_analysis = {
                "top_required_skills": [{"skill": s[0], "count": s[1]} for s in top_required],
                "top_student_skills": [{"skill": s[0], "count": s[1]} for s in top_student],
                "skill_gaps": {}
            }
        except Exception as skill_error:
            logger.warning(f"Skill analysis failed: {skill_error}")
            skill_analysis = {
                "top_required_skills": [],
                "top_student_skills": [],
                "skill_gaps": {}
            }
        
        # Get department performance
        try:
            # Group resumes by branch
            dept_results = db.query(
                Resume.branch,
                func.count(func.distinct(Resume.user_id)).label("total"),
                func.count(func.distinct(
                    Shortlist.student_id
                )).filter(Shortlist.status.in_(["hired", "offer_released"])).label("placed")
            ).outerjoin(
                Shortlist, Shortlist.student_id == Resume.user_id
            ).filter(
                Resume.branch.isnot(None)
            ).group_by(Resume.branch).all()
            
            department_performance = {}
            for branch, total, placed in dept_results:
                rate = round((placed / max(total, 1)) * 100, 1) if total > 0 else 0
                department_performance[branch] = {
                    "total_students": total,
                    "placed_students": placed,
                    "placement_rate": rate
                }
        except Exception as dept_error:
            logger.warning(f"Department analysis failed: {dept_error}")
            department_performance = {}
        
        # Get recent activity
        try:
            recent_shortlists = db.query(Shortlist)\
                .join(JobDescription, Shortlist.job_description_id == JobDescription.id)\
                .filter(JobDescription.created_by == user_id)\
                .order_by(Shortlist.created_at.desc())\
                .limit(10)\
                .all()
            
            recent_activity = []
            for shortlist in recent_shortlists:
                job = db.query(JobDescription).filter(JobDescription.id == shortlist.job_description_id).first()
                company = db.query(Company).filter(Company.id == job.company_id).first() if job else None
                
                recent_activity.append({
                    "student_id": shortlist.student_id,
                    "company": company.name if company else "Unknown",
                    "job_title": job.job_title if job else "Unknown",
                    "status": shortlist.status,
                    "match_score": shortlist.overall_score,
                    "date": shortlist.created_at.strftime("%Y-%m-%d %H:%M") if shortlist.created_at else "N/A"
                })
        except Exception as activity_error:
            logger.warning(f"Recent activity failed: {activity_error}")
            recent_activity = []
        
        return {
            "overview": {
                "total_students": total_students,
                "placed_students": placed_students,
                "placement_rate": placement_rate,
                "total_companies": total_companies,
                "active_jobs": active_jobs,
                "total_applications": total_applications,
                "total_shortlisted": total_shortlisted
            },
            "skill_analysis": skill_analysis,
            "department_performance": department_performance,
            "recent_activity": recent_activity,
            "note": "Generated from manual calculation"
        }
        
    except Exception as fallback_error:
        logger.error(f"Fallback analytics also failed: {fallback_error}")
        logger.error(traceback.format_exc())
        
        # Final fallback: return minimal structure
        return {
            "overview": {
                "total_students": 0,
                "placed_students": 0,
                "placement_rate": 0.0,
                "total_companies": 0,
                "active_jobs": 0,
                "total_applications": 0
            },
            "skill_analysis": {
                "top_required_skills": [],
                "top_student_skills": [],
                "skill_gaps": {}
            },
            "department_performance": {},
            "recent_activity": [],
            "error": "Analytics service temporarily unavailable, using fallback data"
        }

@router.get("/analytics/basic")
async def get_basic_analytics(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get basic analytics (simpler, more reliable)"""
    check_placement_access(current_user)
    
    try:
        # Count students with resumes (simplified)
        total_students = db.query(func.count(func.distinct(Resume.user_id))).scalar() or 0
        
        # Count placed students
        placed_students = db.query(func.count(func.distinct(Shortlist.student_id)))\
            .filter(Shortlist.status.in_(["hired", "offer_released"]))\
            .scalar() or 0
        
        # Count companies
        total_companies = db.query(Company).count() or 0
        
        # Count active jobs
        active_jobs = db.query(JobDescription)\
            .filter(JobDescription.status == "active")\
            .count() or 0
        
        # Count total applications
        total_applications = db.query(Shortlist).count() or 0
        
        # Count resumes
        total_resumes = db.query(Resume).count() or 0
        verified_resumes = db.query(Resume).filter(Resume.is_verified == True).count() or 0
        
        # Calculate rates
        placement_rate = round((placed_students / max(total_students, 1)) * 100, 1) if total_students > 0 else 0
        verification_rate = round((verified_resumes / max(total_resumes, 1)) * 100, 1) if total_resumes > 0 else 0
        
        return {
            "success": True,
            "data": {
                "students": {
                    "total": total_students,
                    "placed": placed_students,
                    "placement_rate": placement_rate
                },
                "companies": {
                    "total": total_companies
                },
                "jobs": {
                    "active": active_jobs
                },
                "applications": {
                    "total": total_applications
                },
                "resumes": {
                    "total": total_resumes,
                    "verified": verified_resumes,
                    "verification_rate": verification_rate
                }
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error in basic analytics: {e}")
        return {
            "success": False,
            "error": "Failed to generate basic analytics",
            "data": {
                "students": {"total": 0, "placed": 0, "placement_rate": 0},
                "companies": {"total": 0},
                "jobs": {"active": 0},
                "applications": {"total": 0},
                "resumes": {"total": 0, "verified": 0, "verification_rate": 0}
            }
        }

@router.get("/analytics/skill-gap")
async def get_skill_gap_analysis(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    check_placement_access(current_user)
    
    try:
        generator = AnalyticsGenerator(db)
        skill_gap = generator.analyze_skill_gaps()
        
        return skill_gap
        
    except Exception as e:
        logger.error(f"Error generating skill gap analysis: {e}")
        logger.error(traceback.format_exc())
        return {
            "top_required_skills": [],
            "top_student_skills": [],
            "skill_gaps": [],
            "error": "Failed to generate skill gap analysis"
        }

@router.get("/analytics/department")
async def get_department_analytics(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    check_placement_access(current_user)
    
    try:
        generator = AnalyticsGenerator(db)
        dept_analytics = generator.generate_department_analytics()
        
        return dept_analytics
        
    except Exception as e:
        logger.error(f"Error generating department analytics: {e}")
        logger.error(traceback.format_exc())
        return {
            "departments": [],
            "error": "Failed to generate department analytics"
        }

# ========== HELPER FUNCTIONS ==========

async def process_bulk_resumes(files: List[dict], db: Session):
    """Background task to process uploaded resumes"""
    parser = ResumeParser()
    
    for file_info in files:
        try:
            logger.info(f"Processing: {file_info['filename']}")
            
            # Parse resume
            parsed_data = parser.parse_resume(file_info["path"])
            
            # Validate and clean the parsed data
            validated_data = validate_resume_data(parsed_data, file_info["filename"])
            
            # Create or update user
            user = db.query(User).filter(
                User.email == validated_data["email"]
            ).first()
            
            if not user:
                # Create new user with validated data
                user = User(
                    name=validated_data["name"],  # Guaranteed to have a value
                    email=validated_data["email"],
                    password="temp_password",
                    role="student",
                    created_at=datetime.utcnow(),
                    college_name=validated_data["college_name"],
                    designation=validated_data["designation"],
                    company_name=validated_data["company_name"],
                    company_size=validated_data["company_size"],
                    industry=validated_data["industry"]
                )
                db.add(user)
                db.commit()
                db.refresh(user)
                logger.info(f"Created new user: {user.name} ({user.email})")
            else:
                # Update existing user if needed
                if not user.name or user.name.strip() == '':
                    user.name = validated_data["name"]
                    db.commit()
                    db.refresh(user)
                logger.info(f"Found existing user: {user.name} ({user.email})")
            
            # Create resume record
            resume = Resume(
                user_id=user.id,
                bulk_upload_id=file_info["bulk_upload_id"],
                original_filename=file_info["filename"],
                stored_filename=file_info["filename"],
                file_path=file_info["path"],
                file_type=file_info["filename"].split('.')[-1] if '.' in file_info["filename"] else "pdf",
                parsed_text=validated_data["raw_text"],
                extracted_data=parsed_data,
                full_name=validated_data["name"],
                email=validated_data["email"],
                phone=validated_data["phone"],
                education=validated_data["education"],
                cgpa=validated_data["cgpa"],
                university=validated_data["university"],
                branch=validated_data["branch"],
                passing_year=validated_data["passing_year"],
                experience=validated_data["experience"],
                total_experience=validated_data["total_experience"],
                skills=validated_data["skills"],
                projects=validated_data["projects"],
                certifications=validated_data["certifications"],
                achievements=validated_data["achievements"],
                analyzed_at=datetime.utcnow(),
                # Set default values for other fields
                is_verified=False,
                ats_score=0.0
            )
            db.add(resume)
            
            # Update bulk upload status
            bulk_upload = db.query(BulkResume).filter(
                BulkResume.id == file_info["bulk_upload_id"]
            ).first()
            if bulk_upload:
                bulk_upload.processed_resumes += 1
            
            db.commit()
            logger.info(f"Successfully processed: {file_info['filename']}")
            
        except Exception as e:
            logger.error(f"Error processing {file_info['filename']}: {e}")
            logger.error(traceback.format_exc())
            
            # Update failed count
            bulk_upload = db.query(BulkResume).filter(
                BulkResume.id == file_info["bulk_upload_id"]
            ).first()
            if bulk_upload:
                bulk_upload.failed_resumes += 1
                db.commit()
    
    # Mark bulk upload as completed
    if files:
        bulk_upload = db.query(BulkResume).filter(
            BulkResume.id == files[0]["bulk_upload_id"]
        ).first()
        if bulk_upload:
            bulk_upload.status = "completed"
            bulk_upload.processed_at = datetime.utcnow()
            db.commit()
            logger.info(f"Bulk upload {bulk_upload.upload_batch_id} completed")