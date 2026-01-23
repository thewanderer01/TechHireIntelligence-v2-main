from sqlalchemy import Column, Integer, String, DateTime, Float, JSON
from app.core.database import Base
from datetime import datetime

class PlacementAnalytics(Base):
    __tablename__ = "placement_analytics"

    id = Column(Integer, primary_key=True, index=True)
    
    # Analytics Period
    analytics_date = Column(DateTime, default=datetime.utcnow)
    period_type = Column(String(50), default="daily")  # daily, weekly, monthly
    
    # Placement Metrics
    total_students = Column(Integer, default=0)
    placed_students = Column(Integer, default=0)
    placement_rate = Column(Float, default=0.0)
    
    # Company Metrics
    total_companies = Column(Integer, default=0)
    active_companies = Column(Integer, default=0)
    
    # Job Metrics
    total_jobs_posted = Column(Integer, default=0)
    active_jobs = Column(Integer, default=0)
    
    # Application Metrics
    total_applications = Column(Integer, default=0)
    applications_per_job = Column(Float, default=0.0)
    
    # Skill Gap Analysis
    top_required_skills = Column(JSON, nullable=True)
    top_missing_skills = Column(JSON, nullable=True)
    
    # Department-wise Analysis
    department_stats = Column(JSON, nullable=True)  # {dept_name: {total: X, placed: Y, rate: Z}}
    
    # Company-wise Analysis
    company_stats = Column(JSON, nullable=True)  # {company_name: {offers: X, hires: Y}}
    
    created_at = Column(DateTime, default=datetime.utcnow)
