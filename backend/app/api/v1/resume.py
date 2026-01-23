import os
import uuid
from typing import List

from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.models.resume import Resume
from app.services.pdf_parser import extract_text_from_pdf_bytes
from app.services.docx_parser import extract_text_from_docx_bytes
from app.services.skill_extractor import extract_skills_from_text
from app.services.ats_score import calculate_ats_score

router = APIRouter()

UPLOAD_DIR = "uploads/resumes"


@router.post("/upload/{user_id}")
async def upload_resume(user_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    # 1. Validate user
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role != "student":
        raise HTTPException(status_code=400, detail="User is not a student")

    # 2. Prepare file names
    original_name = file.filename or "resume"
    ext = ""
    if "." in original_name:
        ext = original_name.rsplit(".", 1)[-1].lower()

    unique_name = f"{uuid.uuid4().hex}.{ext}" if ext else uuid.uuid4().hex

    # 3. Read bytes once
    contents = await file.read()

    # 4. Save to disk
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    file_path = os.path.join(UPLOAD_DIR, unique_name)
    with open(file_path, "wb") as f:
        f.write(contents)

    # 5. Parse text CORRECTLY
    parsed_text: str | None = None

    is_pdf = (file.content_type == "application/pdf") or original_name.lower().endswith(".pdf")
    is_docx = (file.content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document") or original_name.lower().endswith(".docx")

    if is_pdf:
        # ✅ Use PyMuPDF for PDFs
        parsed_text = extract_text_from_pdf_bytes(contents)
    elif is_docx:
        # ✅ Use Custom DOCX Parser
        parsed_text = extract_text_from_docx_bytes(contents)
    else:
        # Fallback for .txt or others
        try:
            parsed_text = contents.decode(errors="ignore")
        except Exception:
            parsed_text = None

    # 6. Skill extraction & ATS (only if we have some text)
    if parsed_text:
        skills_found = extract_skills_from_text(parsed_text)
        ats = calculate_ats_score(skills_found, skills_found) if skills_found else 0
    else:
        skills_found = []
        ats = 0

    resume = Resume(
        user_id=user_id,
        original_filename=original_name,
        stored_filename=unique_name,
        file_path=file_path,
        file_type=file.content_type,
        parsed_text=parsed_text,
        skills=",".join(skills_found) if skills_found else None,
        ats_score=ats,
    )

    db.add(resume)
    db.commit()
    db.refresh(resume)

    return {
        "message": "Resume uploaded successfully",
        "resume_id": resume.id,
        "original_filename": resume.original_filename,
        "file_type": resume.file_type,
    }


@router.get("/list/{user_id}")
def list_resumes(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    resumes = db.query(Resume).filter(Resume.user_id == user_id).order_by(Resume.uploaded_at.desc()).all()

    return [
        {
            "id": r.id,
            "original_filename": r.original_filename,
            "uploaded_at": r.uploaded_at,
            "file_type": r.file_type,
        }
        for r in resumes
    ]


@router.get("/detail/{resume_id}")
def get_resume_detail(resume_id: int, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    # only send preview of parsed text
    preview = None
    if resume.parsed_text:
        preview = resume.parsed_text[:1000]  # up to 1000 chars

    return {
        "id": resume.id,
        "user_id": resume.user_id,
        "original_filename": resume.original_filename,
        "file_type": resume.file_type,
        "file_path": resume.file_path,
        "uploaded_at": resume.uploaded_at,
        "skills": resume.skills.split(",") if resume.skills else None,
        "ats_score": resume.ats_score,
        "parsed_text_preview": preview,
    }