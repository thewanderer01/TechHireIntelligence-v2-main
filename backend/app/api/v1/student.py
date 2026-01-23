from app.services.role_fit import evaluate_role_fit
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, HttpUrl
from typing import Optional, List, Dict
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models.user import User
from app.models.student_profile import StudentProfile
from app.models.resume import Resume

from app.services.career_planner import (
    get_target_skills_for_role,
    normalize_skills,
    generate_learning_roadmap,
)

from app.services.recommendation_engine import generate_recommendations
from app.services.skill_benchmark import benchmark_skills

router = APIRouter()


# -------------------------
# Student Profile Schemas
# -------------------------
class StudentProfileBase(BaseModel):
    branch: Optional[str] = None
    semester: Optional[str] = None
    college_name: Optional[str] = None
    passing_year: Optional[int] = None
    skills: Optional[str] = None
    target_role: Optional[str] = None
    github_url: Optional[HttpUrl] = None
    linkedin_url: Optional[HttpUrl] = None
    portfolio_url: Optional[HttpUrl] = None


class StudentProfileResponse(StudentProfileBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True


# -------------------------
# Roadmap Schemas
# -------------------------
class RoadmapRequest(BaseModel):
    target_role: str


class RoadmapResponse(BaseModel):
    target_role: str
    current_skills: List[str]
    target_skills: List[str]
    missing_skills: List[str]
    roadmap: Dict[str, List[str]]

    class Config:
        from_attributes = True


# -------------------------
# Recommendation Schema
# -------------------------
class RecommendationResponse(BaseModel):
    missing_skills: List[str]
    recommended_projects: List[str]
    recommended_certifications: List[str]

    class Config:
        from_attributes = True


# -------------------------
# Helpers
# -------------------------
def _split_skills(skills_str: Optional[str]) -> List[str]:
    if not skills_str:
        return []
    return [s.strip().lower() for s in skills_str.split(",") if s.strip()]


# -------------------------
# CREATE / UPDATE PROFILE
# -------------------------
@router.post("/profile/{user_id}", response_model=StudentProfileResponse)
def create_or_update_profile(
    user_id: int,
    profile_data: StudentProfileBase,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.role != "student":
        raise HTTPException(status_code=400, detail="User is not a student")

    # Convert HttpUrl fields to plain strings
    profile_dict = profile_data.model_dump(exclude_unset=True)
    for field in ["github_url", "linkedin_url", "portfolio_url"]:
        if field in profile_dict and profile_dict[field] is not None:
            profile_dict[field] = str(profile_dict[field])

    profile = (
        db.query(StudentProfile)
        .filter(StudentProfile.user_id == user_id)
        .first()
    )

    if profile:
        for field, value in profile_dict.items():
            setattr(profile, field, value)
    else:
        profile = StudentProfile(
            user_id=user_id,
            **profile_dict,
        )
        db.add(profile)

    db.commit()
    db.refresh(profile)
    return profile


# -------------------------
# GET PROFILE
# -------------------------
@router.get("/profile/{user_id}", response_model=StudentProfileResponse)
def get_profile(user_id: int, db: Session = Depends(get_db)):
    profile = (
        db.query(StudentProfile)
        .filter(StudentProfile.user_id == user_id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


# -------------------------
# GENERATE LEARNING ROADMAP + AUTO-SAVE TARGET ROLE
# -------------------------
@router.post("/roadmap/{user_id}", response_model=RoadmapResponse)
def generate_student_roadmap(
    user_id: int,
    body: RoadmapRequest,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role != "student":
        raise HTTPException(status_code=400, detail="User is not a student")

    # Fetch existing profile
    profile = (
        db.query(StudentProfile)
        .filter(StudentProfile.user_id == user_id)
        .first()
    )

    # Auto-save target_role (THIS IS THE KEY FEATURE)
    if profile:
        profile.target_role = body.target_role
    else:
        # If no profile exists, create one with target_role
        profile = StudentProfile(
            user_id=user_id,
            target_role=body.target_role
        )
        db.add(profile)

    db.commit()  # Commit the target_role change
    db.refresh(profile)  # Refresh to get latest data

    # Now proceed with roadmap generation
    profile_skills = _split_skills(profile.skills) if profile else []

    latest_resume = (
        db.query(Resume)
        .filter(Resume.user_id == user_id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )
    resume_skills = _split_skills(latest_resume.skills) if latest_resume else []

    combined_skills = normalize_skills(profile_skills + resume_skills)

    target_skills = get_target_skills_for_role(body.target_role)
    if not target_skills:
        raise HTTPException(status_code=400, detail="Invalid target role")

    roadmap = generate_learning_roadmap(combined_skills, target_skills)

    missing = [s for s in target_skills if s.lower() not in combined_skills]

    return RoadmapResponse(
        target_role=body.target_role,
        current_skills=combined_skills,
        target_skills=target_skills,
        missing_skills=missing,
        roadmap=roadmap,
    )


# -------------------------
# PROJECT & CERTIFICATION RECOMMENDATIONS
# -------------------------
@router.get(
    "/recommendations/{user_id}",
    response_model=RecommendationResponse,
)
def get_student_recommendations(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user or user.role != "student":
        raise HTTPException(status_code=404, detail="Student not found")

    latest_resume = (
        db.query(Resume)
        .filter(Resume.user_id == user_id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )

    if not latest_resume or not latest_resume.skills:
        raise HTTPException(
            status_code=400,
            detail="Upload resume and generate roadmap first",
        )

    current_skills = _split_skills(latest_resume.skills)
    normalized_current_skills = normalize_skills(current_skills)

    target_role = "full_stack_developer"
    target_skills = get_target_skills_for_role(target_role)

    missing_skills = [
        s for s in target_skills if s.lower() not in normalized_current_skills
    ]

    recommendations = generate_recommendations(missing_skills)

    return RecommendationResponse(
        missing_skills=missing_skills,
        recommended_projects=recommendations["projects"],
        recommended_certifications=recommendations["certifications"],
    )


# -------------------------
# SKILL BENCHMARK (FEATURE 1)
# -------------------------
@router.get("/benchmark/{user_id}")
def get_skill_benchmark(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user or user.role != "student":
        raise HTTPException(status_code=404, detail="Student not found")

    resume = (
        db.query(Resume)
        .filter(Resume.user_id == user_id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )

    if not resume or not resume.skills:
        raise HTTPException(
            status_code=400,
            detail="Upload resume first to calculate benchmark",
        )

    current_skills = _split_skills(resume.skills)

    target_skills = get_target_skills_for_role("full_stack_developer")

    return benchmark_skills(current_skills, target_skills)


# --------------------------------------------
# Role Suitability & Career Readiness Engine
# --------------------------------------------
@router.get("/role-fit/{user_id}")
def get_role_fit(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user or user.role != "student":
        raise HTTPException(status_code=404, detail="Student not found")

    resume = (
        db.query(Resume)
        .filter(Resume.user_id == user_id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )

    if not resume or not resume.skills:
        raise HTTPException(
            status_code=400,
            detail="Upload resume first to evaluate role suitability",
        )

    current_skills = _split_skills(resume.skills)

    return evaluate_role_fit(current_skills)


# --------------------------------------------
# OFFER MANAGEMENT (STUDENT SIDE)
# --------------------------------------------
from app.models.offer import Offer
from app.models.job_application import JobApplication
from app.models.job_description import JobDescription
from app.models.company import Company

class OfferResponse(BaseModel):
    response: str # accepted, rejected

@router.get("/recruiter-offers")
def get_student_offers(db: Session = Depends(get_db), current_user = Depends(get_current_user)): # Need get_current_user
    # Ensure student role (assumed checked by get_current_user or similar logic, 
    # but student.py usually relies on current_user being passed if we add the dependency)
    # The file currently doesn't import get_current_user. I need to add it to imports or check how auth is handled.
    # Looking at file: `from app.core.auth import get_current_user` is MISSING in imports block.
    # Wait, the other endpoints take `user_id` as path param, not `current_user` dependency. 
    # Public endpoints? No, they seem internal but unsafe if just user_id?
    # Actually `router = APIRouter()` is used.
    # I should follow the pattern. 
    # BUT, strict security "Student can only view THEIR own offers". 
    # Using `user_id` param is risky if no auth check.
    # I will stick to `current_user` dependency for safety as requested.
    pass 
    # ... Wait, I can't just inject code if imports are missing.
    # I'll add imports in the block.
    
    # Re-reading file content from Step 1141:
    # It imports: `from app.core.database import get_db`
    # It DOES NOT import `get_current_user`.
    # It seems previous student endpoints trust the `user_id` passed in path (maybe validated by gateway or just insecure MVP).
    # "ABSOLUTE RULES ... DO NOT break ... Student registration & login".
    # I should add `get_current_user` to imports if I want to be safe.
    
    # Use existing pattern but with safety? 
    # Recruiter module used `check_recruiter_access`.
    # I'll implement with `user_id` if that's the pattern, but Validate it matches token?
    # I will add `from app.core.auth import get_current_user` inside the function or file top?
    # `student.py` seems to NOT have auth imports.
    # I will just import it inside the function to avoid breaking top-level if circular (unlikely).
    # Or better, add it to top-level imports in this Replace block if I can match a large block?
    # I'll just append at the end and import locally for the new functions.

    from app.core.auth import get_current_user
    
    user_id = current_user.id
    
    offers = db.query(Offer).join(JobApplication).filter(
        JobApplication.student_id == user_id,
        Offer.status == "issued" 
    ).all()
    
    results = []
    for offer in offers:
        job_app = offer.application
        job = db.query(JobDescription).filter(JobDescription.id == job_app.job_id).first()
        # Company? Recruiter created job.
        company_name = "TechHire Recruiter"
        if job.company_id:
             company = db.query(Company).filter(Company.id == job.company_id).first()
             if company:
                 company_name = company.name

        results.append({
            "id": offer.id,
            "job_title": job.job_title,
            "company_name": company_name,
            "annual_salary": offer.annual_salary,
            "joining_date": offer.joining_date,
            "expiration_date": offer.expiration_date,
            "notes": offer.notes,
            "status": offer.status
        })
    return results

@router.post("/recruiter-offers/{offer_id}/respond")
def respond_to_offer(
    offer_id: int, 
    response_data: OfferResponse, 
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user) # Need this
):
    from app.core.auth import get_current_user
    
    user_id = current_user.id
    
    offer = db.query(Offer).join(JobApplication).filter(
        Offer.id == offer_id,
        JobApplication.student_id == user_id
    ).first()
    
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
        
    if offer.status != "issued":
         raise HTTPException(status_code=400, detail="Offer is no longer active")

    if response_data.response == "accepted":
        offer.status = "accepted"
        offer.application.status = "hired" # or "offer_accepted"
    elif response_data.response == "rejected":
        offer.status = "rejected"
        offer.application.status = "offer_rejected"
    else:
        raise HTTPException(status_code=400, detail="Invalid response")
        
    offer.updated_at = datetime.utcnow()
    offer.application.updated_at = datetime.utcnow()
    
    db.commit()
    return {"message": f"Offer {response_data.response} successfully"}