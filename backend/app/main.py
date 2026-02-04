from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import os

from app.api.v1 import auth, student, resume, interview, placement, recruiter, public
from app.core.database import Base, engine

# Initialize FastAPI app
app = FastAPI(
    title="TechHire Intelligence API",
    version="1.0.0",
    debug=True
)

# Ensure uploads directory exists
os.makedirs("uploads", exist_ok=True)

# Mount static files
app.mount("/static", StaticFiles(directory="uploads"), name="static")

# CORS configuration
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

# Add CORS Middleware using add_middleware properly
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create tables (dev mode)
# Ideally this should be in a startup event or migration script, but keeping as is for now
Base.metadata.create_all(bind=engine)

@app.get("/")
def read_root():
    return {"message": "TechHire Intelligence Backend is running 🚀"}

@app.get("/health")
def health_check():
    return {"status": "ok"}

# Routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(student.router, prefix="/api/v1/student", tags=["student"])
app.include_router(resume.router, prefix="/api/v1/resume", tags=["resume"])
app.include_router(interview.router, prefix="/api/v1/interview", tags=["interview"])
app.include_router(placement.router, prefix="/api/v1/placement", tags=["placement"])
app.include_router(recruiter.router, prefix="/api/v1/recruiter", tags=["recruiter"])
app.include_router(public.router, prefix="/api/v1/public", tags=["public"])