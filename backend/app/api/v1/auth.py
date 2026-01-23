from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.core.auth import create_access_token, verify_password

import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/register")
async def register(user_data: dict, db: Session = Depends(get_db)):
    # Check if user already exists
    existing_user = db.query(User).filter(User.email == user_data["email"]).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Validate role
    valid_roles = ["student", "placement_cell", "recruiter"]
    if user_data.get("role") not in valid_roles:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    # Create user
    user = User(
        name=user_data["name"],
        email=user_data["email"],
        password=user_data["password"],  # In production, hash this
        role=user_data.get("role", "student")
    )
    
    db.add(user)
    db.commit()
    db.refresh(user)
    
    return {
        "message": "User created successfully",
        "user_id": user.id
    }

@router.post("/login")
async def login(credentials: dict, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == credentials["email"]).first()
    
    if not user or user.password != credentials["password"]:  # In production, use hashed passwords
        logger.warning(f"Failed login attempt for email: {credentials['email']}")
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    logger.info(f"Successful login for user: {user.email} with role: {user.role}")
    
    # Create access token
    access_token = create_access_token(data={"sub": user.email, "user_id": user.id, "role": user.role})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id,
        "role": user.role,
        "name": user.name
    }