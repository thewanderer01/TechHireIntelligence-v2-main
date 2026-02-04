from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, and_
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models.user import User
from app.models.company import Company
from app.models.job_description import JobDescription
from app.models.job_application import JobApplication
from app.models.interview import Interview
from app.models.offer import Offer
from app.services.docx_parser import extract_text_from_docx_bytes
from app.services.docx_parser import extract_text_from_docx_bytes
import os

router = APIRouter()

# ========== SCHEMAS ==========

class JobCreate(BaseModel):
    company_id: int
    job_title: str
    job_type: str = "Full-time"
    location: str = "Remote"
    description: str
    requirements: Optional[str] = None
    salary_range: Optional[str] = None
    application_deadline: Optional[datetime] = None
    status: str = "active"

class ApplicationStatusUpdate(BaseModel):
    status: str
    recruiter_notes: Optional[str] = None
    rejection_reason: Optional[str] = None

class InterviewCreate(BaseModel):
    application_id: int
    scheduled_at: datetime
    duration_minutes: int = 30
    interview_type: str = "technical"
    meeting_link: Optional[str] = None
    location: Optional[str] = None
    assessment_link: Optional[str] = None
    assessment_deadline: Optional[datetime] = None

class OfferCreate(BaseModel):
    application_id: int
    annual_salary: str
    joining_date: Optional[datetime] = None
    expiration_date: Optional[datetime] = None
    notes: Optional[str] = None

# ========== AUTH & PERMISSIONS ==========

def check_recruiter_access(current_user):
    """
    Dependency to verify user has 'recruiter' role.
    Returns: user_id (int)
    Throws: 403 Forbidden if not recruiter
    """
    role = current_user.get("role") if isinstance(current_user, dict) else current_user.role
    user_id = current_user.get("user_id") if isinstance(current_user, dict) else current_user.id
    
    if role != "recruiter":
        raise HTTPException(
            status_code=403, 
            detail="Access denied. Recruiter role required."
        )
    return user_id

# ========== DASHBOARD ==========

@router.get("/dashboard")
async def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get consolidated stats for Recruiter Dashboard."""
    recruiter_id = check_recruiter_access(current_user)
    
    active_jobs_count = db.query(JobDescription).filter(
        JobDescription.created_by == recruiter_id,
        JobDescription.status == "active"
    ).count()
    
    total_candidates = db.query(JobApplication).join(JobDescription).filter(
        JobDescription.created_by == recruiter_id
    ).count()
    
    upcoming_interviews = db.query(Interview).filter(
        Interview.recruiter_id == recruiter_id,
        Interview.scheduled_at >= datetime.utcnow(),
        Interview.status == "scheduled"
    ).count()
    
    offers_released = db.query(Offer).filter(
        Offer.created_by == recruiter_id,
        Offer.status == "issued"
    ).count()
    
    recent_applications = db.query(JobApplication).join(JobDescription).filter(
        JobDescription.created_by == recruiter_id
    ).order_by(desc(JobApplication.applied_at)).limit(5).all()
    
    formatted_recent = []
    for app in recent_applications:
        student = db.query(User).filter(User.id == app.student_id).first()
        formatted_recent.append({
            "id": app.id,
            "student_name": student.name if student else "Unknown",
            "job_title": app.job.job_title,
            "status": app.status,
            "applied_at": app.applied_at
        })

    return {
        "active_jobs": active_jobs_count,
        "total_candidates": total_candidates,
        "upcoming_interviews": upcoming_interviews,
        "offers_released": offers_released,
        "recent_activity": formatted_recent
    }

# ========== JOB MANAGEMENT ==========

@router.get("/jobs")
async def get_my_jobs(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """List all jobs created by this recruiter."""
    recruiter_id = check_recruiter_access(current_user)
    
    jobs = db.query(JobDescription).filter(
        JobDescription.created_by == recruiter_id
    ).order_by(desc(JobDescription.created_at)).all()
    
    return jobs

@router.post("/jobs")
async def create_job(
    job_data: JobCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Create a new job posting."""
    recruiter_id = check_recruiter_access(current_user)
    
    job_dict = job_data.dict()
    job_dict["created_by"] = recruiter_id
    
    # Requirements mapping (the model has 'required_skills' as JSON, schema has 'requirements' string)
    # We'll put the string requirements in description or map appropriately
    # The model actually has 'description' and 'required_skills' (JSON).
    # Let's verify model fields. JobDescription has: required_skills (JSON), description (Text), responsibilities (Text).
    # Schema has 'requirements' (str). We can map this to 'responsibilities' or just append to description.
    # Let's iterate: JobDescription model also has `experience_required` etc. 
    # For now, let's keep it simple and just map fields that exist.
    
    new_job = JobDescription(
        company_id=job_data.company_id,
        job_title=job_data.job_title,
        job_type=job_data.job_type,
        location=job_data.location,
        description=job_data.description,
        salary_range=job_data.salary_range,
        application_deadline=job_data.application_deadline,
        status=job_data.status,
        created_by=recruiter_id,
        # Defaulting others
        responsibilities=job_data.requirements # treat requirements string as responsibilities text
    )
    
    db.add(new_job)
    db.commit()
    db.refresh(new_job)
    return new_job

@router.put("/jobs/{job_id}")
async def update_job(
    job_id: int,
    job_data: dict,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Update job details."""
    recruiter_id = check_recruiter_access(current_user)
    
    job = db.query(JobDescription).filter(
        JobDescription.id == job_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or access denied")
        
    for key, value in job_data.items():
        if hasattr(job, key):
            setattr(job, key, value)
            
    job.updated_at = datetime.utcnow()
    db.commit()
    return job

@router.put("/jobs/{job_id}/close")
async def close_job(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Close a job (no more applications)."""
    recruiter_id = check_recruiter_access(current_user)
    
    job = db.query(JobDescription).filter(
        JobDescription.id == job_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or access denied")
        
    job.status = "closed"
    job.updated_at = datetime.utcnow()
    db.commit()
    return {"message": "Job closed successfully", "status": "closed"}

@router.delete("/jobs/{job_id}")
async def delete_job(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Delete a job if no applications exist."""
    recruiter_id = check_recruiter_access(current_user)
    
    job = db.query(JobDescription).filter(
        JobDescription.id == job_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or access denied")
        
    # Check for applications
    app_count = db.query(JobApplication).filter(JobApplication.job_id == job_id).count()
    if app_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete job with {app_count} active applications. Close it instead.")
        
    db.delete(job)
    db.commit()
    return {"message": "Job deleted successfully"}

# ========== CANDIDATE PIPELINE (ATS) ==========

@router.get("/jobs/{job_id}/candidates")
async def get_job_candidates(
    job_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get all candidates for a specific job (ATS view)."""
    recruiter_id = check_recruiter_access(current_user)
    
    # Verify job ownership
    job = db.query(JobDescription).filter(
        JobDescription.id == job_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or access denied")
        
    applications = db.query(JobApplication).filter(
        JobApplication.job_id == job_id
    ).all()
    
    results = []
    for app in applications:
        student = db.query(User).filter(User.id == app.student_id).first()
        results.append({
            "application_id": app.id,
            "student_id": app.student_id,
            "student_name": student.name if student else "Unknown",
            "student_email": student.email if student else "",
            "phone": student.phone if student and hasattr(student, 'phone') else "N/A",  # Ensure user model has phone or check JSON
            "job_title": job.job_title,
            "status": app.status,
            "applied_at": app.applied_at,
            "resume_link": app.resume_link,
            "recruiter_notes": app.recruiter_notes,
            "recruiter_notes": app.recruiter_notes,
            # "relevance_score": app.relevance_score # Hiding ATS Score
        })
        
    return results

@router.post("/applications/{application_id}/status")
async def update_application_status(
    application_id: int,
    update_data: ApplicationStatusUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Move candidate to a different stage (e.g. Applied -> Interview)."""
    recruiter_id = check_recruiter_access(current_user)
    
    application = db.query(JobApplication).join(JobDescription).filter(
        JobApplication.id == application_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found or access denied")
        
    application.status = update_data.status
    
    # ---------------------------------------------------------
    # ---------------------------------------------------------
    # ATS Scoring Trigger - REMOVED
    # ---------------------------------------------------------
    # Logic removed as per requirement to disable ATS scoring fully.

    # Safety check for Interview Status (Double enforcement in case status passed directly)
    # Safety check for Interview Status - Simplified
    if update_data.status == "interview_scheduled":
         pass # No score check needed

    if update_data.recruiter_notes:
        application.recruiter_notes = update_data.recruiter_notes
    if update_data.rejection_reason:
        application.rejection_reason = update_data.rejection_reason
        
    application.updated_at = datetime.utcnow()
    db.commit()
    
    return {"message": "Status updated successfully", "new_status": application.status}

@router.delete("/applications/{application_id}")
async def delete_application(
    application_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Remove a candidate from the pipeline (delete application)."""
    recruiter_id = check_recruiter_access(current_user)
    
    application = db.query(JobApplication).join(JobDescription).filter(
        JobApplication.id == application_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found or access denied")
        
    # Optional: Delete associated interviews/offers if cascade not set?
    # SQLAlchemy cascade usually handles this if configured, else manual.
    # We will just delete the application.
    
    db.delete(application)
    db.commit()
    return {"message": "Candidate removed from pipeline"}

# ========== INTERVIEW MANAGEMENT ==========

@router.post("/interviews")
async def schedule_interview(
    interview_data: InterviewCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Schedule a new interview."""
    recruiter_id = check_recruiter_access(current_user)
    
    # Verify application belongs to recruiter's job
    application = db.query(JobApplication).join(JobDescription).filter(
        JobApplication.id == interview_data.application_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found or access denied")
        
    # Enforce ATS Score Rule - REMOVED
    # Allow scheduling if status is applied, screening, or shortlisted
    # No score check needed
    
    assessment_email_sent_at = None

    # CODING ROUND VALIDATION & EMAIL AUTOMATION
    if interview_data.interview_type == "coding":
        if not interview_data.assessment_link:
            raise HTTPException(status_code=400, detail="Assessment Link is required for Coding Round")
        
        # MOCK EMAIL SENDING
        student = db.query(User).filter(User.id == application.student_id).first()
        job = application.job
        
        print(f"===========================================================")
        print(f"[MOCK EMAIL] To: {student.email if student else 'Candidate'}")
        print(f"Subject: Coding Assessment – {job.job_title} Interview")
        print(f"-----------------------------------------------------------")
        print(f"Hi {student.name if student else 'Candidate'},")
        print(f"You have been scheduled for the Coding Round interview for the role of {job.job_title}.")
        print(f"Assessment Link: {interview_data.assessment_link}")
        print(f"Deadline: {interview_data.assessment_deadline or 'As soon as possible'}")
        print(f"Please complete the assessment before the deadline.")
        print(f"Best regards,\nHiring Team")
        print(f"===========================================================")
        
        assessment_email_sent_at = datetime.utcnow()

    new_interview = Interview(
        application_id=interview_data.application_id,
        recruiter_id=recruiter_id,
        scheduled_at=interview_data.scheduled_at,
        duration_minutes=interview_data.duration_minutes,
        interview_type=interview_data.interview_type,
        meeting_link=interview_data.meeting_link,
        location=interview_data.location,
        assessment_link=interview_data.assessment_link,
        assessment_deadline=interview_data.assessment_deadline,
        assessment_email_sent_at=assessment_email_sent_at,
        status="scheduled"
    )
    
    # Auto-update status to 'interview_scheduled'
    application.status = "interview_scheduled"
    
    db.add(new_interview)
    db.commit()
    db.refresh(new_interview)
    return new_interview

@router.get("/interviews")
async def get_interviews(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get all active interviews scheduled by this recruiter."""
    recruiter_id = check_recruiter_access(current_user)
    
    interviews = db.query(Interview).filter(
        Interview.recruiter_id == recruiter_id,
        Interview.is_archived == False
    ).order_by(desc(Interview.scheduled_at)).all()
    
    return interviews

@router.delete("/interviews/{interview_id}")
async def cancel_interview(
    interview_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Cancel (or Archive) an interview."""
    recruiter_id = check_recruiter_access(current_user)
    
    interview = db.query(Interview).filter(
        Interview.id == interview_id,
        Interview.recruiter_id == recruiter_id
    ).first()
    
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")

    # If already completed, just archive it (remove from view)
    if interview.status == "completed":
        interview.is_archived = True
        db.commit()
        return {"message": "Interview archived"}
        
    # If scheduled, we revert app status AND archive (cancel)
    application = db.query(JobApplication).filter(JobApplication.id == interview.application_id).first()
    if application:
        # Revert to 'applied' or 'screening'
        # Defaulting to 'applied' as per plan
        application.status = "applied"
        
    # Soft Delete / Archive
    interview.status = "cancelled"
    interview.is_archived = True
    db.commit()
    
    return {"message": "Interview cancelled and removed from list"}

class InterviewDecision(BaseModel):
    decision: str  # selected, rejected, next_round
    notes: Optional[str] = None

@router.post("/interviews/{interview_id}/decision")
async def record_interview_decision(
    interview_id: int,
    decision_data: InterviewDecision,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Record interview outcome and update application status."""
    try:
        recruiter_id = check_recruiter_access(current_user)
        
        # DEBUG LOGS
        print(f"[DEBUG] Decision Request: InterviewID={interview_id}, RecruiterID={recruiter_id}, Data={decision_data}")

        interview = db.query(Interview).filter(
            Interview.id == interview_id
        ).first()
        
        # 1. Interview exists
        if not interview:
            print(f"[DEBUG] Interview {interview_id} not found")
            raise HTTPException(status_code=404, detail="Interview not found")

        # 2. Recruiter owns interview
        if interview.recruiter_id != recruiter_id:
            print(f"[DEBUG] Unauthorized: Interview Recruiter {interview.recruiter_id} != Current {recruiter_id}")
            raise HTTPException(status_code=403, detail="Unauthorized: You do not own this interview")

        print(f"[DEBUG] Interview Found. Status={interview.status}")

        # 3. Check status
        if interview.status != "scheduled":
            print(f"[DEBUG] Invalid Status: {interview.status}. Expecting 'scheduled'")
            raise HTTPException(status_code=400, detail=f"Interview already processed (Status: {interview.status})")

        # 4. Check Decision Value (Pydantic validation handles basic enum, but we double check logic if needed)
        valid_decisions = ["selected", "rejected", "next_round"]
        if decision_data.decision not in valid_decisions:
             print(f"[DEBUG] Invalid decision value: {decision_data.decision}")
             raise HTTPException(status_code=400, detail=f"Invalid decision value. Must be one of {valid_decisions}")

        # 5. Application exists
        application = db.query(JobApplication).filter(JobApplication.id == interview.application_id).first()
        if not application:
            print(f"[DEBUG] Application not found for interview {interview_id}")
            raise HTTPException(status_code=404, detail="Application not found")

        # Update Interview
        interview.status = "completed"
        if decision_data.notes:
            interview.feedback = decision_data.notes
            
        # Update Application Status based on decision
        old_status = application.status
        if decision_data.decision == "selected":
            application.status = "selected"
        elif decision_data.decision == "rejected":
            application.status = "rejected"
            if decision_data.notes:
                application.rejection_reason = decision_data.notes
        elif decision_data.decision == "next_round":
            application.status = "interview_scheduled"
            
        print(f"[DEBUG] Updating App Status: {old_status} -> {application.status}")

        application.updated_at = datetime.utcnow()
        db.commit()
        
        return {"message": "Interview decision recorded", "new_status": application.status}

    except HTTPException as he:
        raise he
    except Exception as e:
        print(f"[ERROR] Strict Exception in record_interview_decision: {str(e)}")
        import traceback
        traceback.print_exc()
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")

# ========== OFFER MANAGEMENT ==========

@router.post("/offers")
async def create_offer(
    offer_data: OfferCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Release a job offer."""
    recruiter_id = check_recruiter_access(current_user)
    
    application = db.query(JobApplication).join(JobDescription).filter(
        JobApplication.id == offer_data.application_id,
        JobDescription.created_by == recruiter_id
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found or access denied")
        
    # Check if offer already exists
    existing_offer = db.query(Offer).filter(Offer.application_id == offer_data.application_id).first()
    if existing_offer:
        raise HTTPException(status_code=400, detail="Offer already exists for this application")
    
    new_offer = Offer(
        application_id=offer_data.application_id,
        created_by=recruiter_id,
        annual_salary=offer_data.annual_salary,
        joining_date=offer_data.joining_date,
        expiration_date=offer_data.expiration_date,
        notes=offer_data.notes,
        status="issued"
    )
    
    # Update application status
    application.status = "offer_released"
    
    db.add(new_offer)
    db.commit()
    db.refresh(new_offer)
    return new_offer

@router.get("/offers")
async def get_offers(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get all offers released by this recruiter."""
    recruiter_id = check_recruiter_access(current_user)
    
    offers = db.query(Offer).filter(
        Offer.created_by == recruiter_id
    ).order_by(desc(Offer.created_at)).all()
    
    # We might want to include student/job details
    results = []
    for offer in offers:
        # Fetch related data if easy, or let frontend do it via other calls
        # Typically better to join or return enriched data
        
        # Enriched response
        app = db.query(JobApplication).filter(JobApplication.id == offer.application_id).first()
        student = db.query(User).filter(User.id == app.student_id).first()
        job = db.query(JobDescription).filter(JobDescription.id == app.job_id).first()
        
        results.append({
            "id": offer.id,
            "annual_salary": offer.annual_salary,
            "status": offer.status,
            "joining_date": offer.joining_date,
            "created_at": offer.created_at,
            "student_name": student.name if student else "Unknown",
            "job_title": job.job_title if job else "Unknown",
            "application_id": offer.application_id
        })
        
    return results

@router.delete("/offers/{offer_id}")
async def delete_offer(
    offer_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Revoke/Delete an offer."""
    recruiter_id = check_recruiter_access(current_user)
    
    offer = db.query(Offer).filter(
        Offer.id == offer_id,
        Offer.created_by == recruiter_id
    ).first()
    
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found or access denied")
        
    # Revert application status
    application = db.query(JobApplication).filter(JobApplication.id == offer.application_id).first()
    if application and application.status == "offer_released":
         # Revert to 'selected' so it can be acted upon again
         application.status = "selected"

    db.delete(offer)
    db.commit()
    return {"message": "Offer revoked successfully"}

# ========== INTERVIEW QUESTION BANK ==========

from app.models.interview_question import InterviewQuestion, InterviewType

class QuestionCreate(BaseModel):
    job_id: int
    interview_type: str  # technical, hr, managerial, coding
    question_text: str
    difficulty: Optional[str] = None # Easy, Medium, Hard

@router.get("/questions")
async def get_questions(
    job_id: Optional[int] = None,
    interview_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Fetch interview questions filtered by Job and Type."""
    recruiter_id = check_recruiter_access(current_user)
    
    query = db.query(InterviewQuestion).filter(InterviewQuestion.recruiter_id == recruiter_id)
    
    if job_id:
        query = query.filter(InterviewQuestion.job_id == job_id)
    if interview_type:
        query = query.filter(InterviewQuestion.interview_type == interview_type)
        
    return query.order_by(desc(InterviewQuestion.created_at)).all()

@router.post("/questions")
async def add_question(
    question_data: QuestionCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Add a new interview question."""
    recruiter_id = check_recruiter_access(current_user)
    
    # Optional: Verify Job belongs to recruiter?
    # job = db.query(JobDescription).filter(JobDescription.id == question_data.job_id, JobDescription.created_by == recruiter_id).first()
    # if not job: raise HTTPException(404, "Job not found")
    
    new_question = InterviewQuestion(
        recruiter_id=recruiter_id,
        job_id=question_data.job_id,
        interview_type=question_data.interview_type,
        question_text=question_data.question_text,
        difficulty=question_data.difficulty
    )
    
    db.add(new_question)
    db.commit()
    db.refresh(new_question)
    return new_question

@router.put("/questions/{question_id}")
async def update_question(
    question_id: int,
    question_data: QuestionCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Update an interview question."""
    recruiter_id = check_recruiter_access(current_user)
    
    question = db.query(InterviewQuestion).filter(
        InterviewQuestion.id == question_id, 
        InterviewQuestion.recruiter_id == recruiter_id
    ).first()
    
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
        
    question.job_id = question_data.job_id
    question.interview_type = question_data.interview_type
    question.question_text = question_data.question_text
    question.difficulty = question_data.difficulty
    
    db.commit()
    db.refresh(question)
    return question

@router.delete("/questions/{question_id}")
async def delete_question(
    question_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Delete an interview question."""
    recruiter_id = check_recruiter_access(current_user)
    
    question = db.query(InterviewQuestion).filter(
        InterviewQuestion.id == question_id, 
        InterviewQuestion.recruiter_id == recruiter_id
    ).first()
    
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
        
    db.delete(question)
    db.commit()
    return {"message": "Question deleted successfully"}
