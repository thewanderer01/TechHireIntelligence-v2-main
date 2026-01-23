from sqlalchemy.orm import Session
from sqlalchemy import func, and_, case
from datetime import datetime, timedelta
from typing import Dict, List
import json

# Import models
from app.models.user import User
from app.models.company import Company
from app.models.job_description import JobDescription
from app.models.shortlist import Shortlist
from app.models.resume import Resume
from app.models.bulk_resume import BulkResume

class AnalyticsGenerator:
    def __init__(self, db: Session, user_id: int):
        self.db = db
        self.user_id = user_id
    
    def generate_dashboard_analytics(self) -> Dict:
        """Generate comprehensive placement dashboard analytics"""
        today = datetime.utcnow()
        thirty_days_ago = today - timedelta(days=30)
        
        analytics = {
            "overview": self.get_overview_stats(),
            "placement_trends": self.get_placement_trends(thirty_days_ago, today),
            "top_companies": self.get_top_companies(),
            "skill_analysis": self.get_skill_analysis(),
            "department_performance": self.get_department_performance(),
            "recent_activity": self.get_recent_activity()
        }
        
        return analytics
    
    def get_overview_stats(self) -> Dict:
        """Get overview statistics with strictly scoped metrics"""
        
        # 1. Total Students (Denominator)
        # Count DISTINCT students who have resumes uploaded by THIS USER via BulkResume
        # And ensure they have role="student"
        total_students = self.db.query(func.count(func.distinct(Resume.user_id)))\
            .join(BulkResume, Resume.bulk_upload_id == BulkResume.id)\
            .join(User, Resume.user_id == User.id)\
            .filter(
                BulkResume.uploader_id == self.user_id,
                User.role == "student"
            )\
            .scalar() or 0
        
        # 2. Placed Students (Numerator)
        # Count DISTINCT students placed in JOBS created by THIS USER
        # Status must be "hired" or "offer_released"
        placed_students = self.db.query(func.count(func.distinct(Shortlist.student_id)))\
            .join(JobDescription, Shortlist.job_description_id == JobDescription.id)\
            .filter(
                Shortlist.status.in_(["hired", "offer_released"]),
                JobDescription.created_by == self.user_id
            )\
            .scalar() or 0
        
        # 3. Placement Rate calculation
        placement_rate = 0.0
        if total_students > 0:
            placement_rate = round((placed_students / total_students) * 100, 2)
            
        # Other stats (scoped to user)
        total_companies = self.db.query(Company).filter(Company.created_by == self.user_id).count() or 0
        
        active_jobs = self.db.query(JobDescription).filter(
            JobDescription.status == "active",
            JobDescription.created_by == self.user_id
        ).count() or 0
        
        total_applications = self.db.query(Shortlist)\
            .join(JobDescription, Shortlist.job_description_id == JobDescription.id)\
            .filter(JobDescription.created_by == self.user_id)\
            .count() or 0
        
        return {
            "total_students": total_students,
            "placed_students": placed_students,
            "placement_rate": placement_rate,
            "total_companies": total_companies,
            "active_jobs": active_jobs,
            "total_applications": total_applications,
            "total_shortlisted": total_applications
        }
    
    def get_placement_trends(self, start_date: datetime, end_date: datetime) -> List[Dict]:
        """Get placement trends over time"""
        trends = []
        
        # Generate daily trends for last 30 days
        current_date = start_date
        while current_date <= end_date:
            next_date = current_date + timedelta(days=1)
            
            placements = self.db.query(Shortlist)\
                .join(JobDescription, Shortlist.job_description_id == JobDescription.id)\
                .filter(
                    and_(
                        Shortlist.status.in_(["hired", "offer_released"]),
                        Shortlist.created_at >= current_date,
                        Shortlist.created_at < next_date,
                        JobDescription.created_by == self.user_id
                    )
                ).count()
            
            trends.append({
                "date": current_date.strftime("%Y-%m-%d"),
                "placements": placements
            })
            
            current_date = next_date
        
        return trends
    
    def get_top_companies(self) -> List[Dict]:
        """Get top companies by placements"""
        # Query to get companies with most hires
        results = self.db.query(
            Company.name,
            func.count(Shortlist.id).label("hires")
        ).join(
            JobDescription, Company.id == JobDescription.company_id
        ).join(
            Shortlist, JobDescription.id == Shortlist.job_description_id
        ).filter(
            Shortlist.status.in_(["hired", "offer_released"]),
            Company.created_by == self.user_id
        ).group_by(
            Company.name
        ).order_by(
            func.count(Shortlist.id).desc()
        ).limit(10).all()
        
        return [{"company": r[0], "hires": r[1]} for r in results]
    
    def get_skill_analysis(self) -> Dict:
        """Analyze skill gaps and requirements"""
        # Get all skills from resumes owned by this user
        all_resumes = self.db.query(Resume)\
            .join(BulkResume, Resume.bulk_upload_id == BulkResume.id)\
            .filter(BulkResume.uploader_id == self.user_id)\
            .all()
        student_skills = {}
        
        for resume in all_resumes:
            if resume.skills:
                # Handle skills whether they're string, list, or JSON
                skills_list = []
                if isinstance(resume.skills, str):
                    try:
                        skills_list = json.loads(resume.skills)
                    except:
                        skills_list = [skill.strip() for skill in resume.skills.split(",")]
                elif isinstance(resume.skills, list):
                    skills_list = resume.skills
                
                for skill in skills_list:
                    if skill:  # Skip empty strings
                        skill_lower = skill.lower().strip()
                        student_skills[skill_lower] = student_skills.get(skill_lower, 0) + 1
        
        # Get required skills from active jobs (USER'S JOBS ONLY)
        active_jobs = self.db.query(JobDescription).filter(
            JobDescription.status == "active",
            JobDescription.created_by == self.user_id
        ).all()
        
        required_skills = {}
        for job in active_jobs:
            if job.required_skills:
                # Handle skills whether they're string, list, or JSON
                skills_list = []
                if isinstance(job.required_skills, str):
                    try:
                        skills_list = json.loads(job.required_skills)
                    except:
                        skills_list = [skill.strip() for skill in job.required_skills.split(",")]
                elif isinstance(job.required_skills, list):
                    skills_list = job.required_skills
                
                for skill in skills_list:
                    if skill:  # Skip empty strings
                        skill_lower = skill.lower().strip()
                        required_skills[skill_lower] = required_skills.get(skill_lower, 0) + 1
        
        # Calculate skill gaps
        skill_gaps = {}
        for skill, demand in required_skills.items():
            supply = student_skills.get(skill, 0)
            gap = demand - supply
            if gap > 0:
                skill_gaps[skill] = {
                    "demand": demand,
                    "supply": supply,
                    "gap": gap
                }
        
        # Top required skills
        top_required = sorted(required_skills.items(), key=lambda x: x[1], reverse=True)[:10]
        
        # Top student skills
        top_student = sorted(student_skills.items(), key=lambda x: x[1], reverse=True)[:10]
        
        return {
            "top_required_skills": [{"skill": s[0], "count": s[1]} for s in top_required],
            "top_student_skills": [{"skill": s[0], "count": s[1]} for s in top_student],
            "skill_gaps": skill_gaps
        }
    
    def get_department_performance(self) -> Dict:
        """Get department-wise placement performance - FIXED"""
        # Query to get department stats based on students with resumes (filtered by user ownership)
        results = self.db.query(
            Resume.branch,
            func.count(func.distinct(Resume.user_id)).label("total_students"),
            func.count(func.distinct(
                case(
                    (and_(
                        Shortlist.status.in_(["hired", "offer_released"]),
                        JobDescription.created_by == self.user_id
                     ), 
                     Shortlist.student_id),
                    else_=None
                )
            )).label("placed_students")
        ).join(
            BulkResume, Resume.bulk_upload_id == BulkResume.id
        ).outerjoin(
            Shortlist, Shortlist.student_id == Resume.user_id
        ).outerjoin(
            JobDescription, Shortlist.job_description_id == JobDescription.id
        ).filter(
            Resume.branch.isnot(None),
            BulkResume.uploader_id == self.user_id
        ).group_by(
            Resume.branch
        ).all()
        
        dept_stats = {}
        for branch, total, placed in results:
            rate = round((placed / max(total, 1)) * 100, 1) if total > 0 else 0
            dept_stats[branch] = {
                "total_students": total,
                "placed_students": placed,
                "placement_rate": rate
            }
        
        return dept_stats
    
    def get_recent_activity(self) -> List[Dict]:
        """Get recent placement activity"""
        recent_shortlists = self.db.query(Shortlist)\
            .join(JobDescription, Shortlist.job_description_id == JobDescription.id)\
            .filter(JobDescription.created_by == self.user_id)\
            .order_by(Shortlist.created_at.desc())\
            .limit(10).all()
        
        activity = []
        for shortlist in recent_shortlists:
            job = self.db.query(JobDescription).filter(
                JobDescription.id == shortlist.job_description_id
            ).first()
            
            company = self.db.query(Company).filter(
                Company.id == job.company_id
            ).first() if job else None
            
            activity.append({
                "student_id": shortlist.student_id,
                "company": company.name if company else "Unknown",
                "job_title": job.job_title if job else "Unknown",
                "status": shortlist.status,
                "match_score": shortlist.overall_score,
                "date": shortlist.created_at.strftime("%Y-%m-%d %H:%M")
            })
        
        return activity
    
    def analyze_skill_gaps(self) -> Dict:
        """Detailed skill gap analysis"""
        skill_analysis = self.get_skill_analysis()
        
        # Calculate overall gap severity
        total_gap = sum(gap["gap"] for gap in skill_analysis["skill_gaps"].values())
        avg_gap_per_skill = total_gap / max(len(skill_analysis["skill_gaps"]), 1)
        
        # Identify critical gaps (gap > 5)
        critical_gaps = {
            skill: data for skill, data in skill_analysis["skill_gaps"].items()
            if data["gap"] > 5
        }
        
        return {
            "total_gap": total_gap,
            "avg_gap_per_skill": round(avg_gap_per_skill, 2),
            "critical_gaps": critical_gaps,
            "detailed_analysis": skill_analysis
        }
    
    def generate_department_analytics(self) -> Dict:
        """Generate detailed department analytics"""
        dept_stats = self.get_department_performance()
        
        # Calculate department rankings
        ranked_depts = sorted(
            dept_stats.items(),
            key=lambda x: x[1]["placement_rate"],
            reverse=True
        )
        
        # Find best and worst performing departments
        best_dept = ranked_depts[0] if ranked_depts else None
        worst_dept = ranked_depts[-1] if ranked_depts else None
        
        return {
            "department_stats": dept_stats,
            "rankings": [
                {
                    "department": dept[0],
                    "placement_rate": dept[1]["placement_rate"],
                    "rank": i + 1
                }
                for i, dept in enumerate(ranked_depts)
            ],
            "best_performing": {
                "department": best_dept[0] if best_dept else None,
                "placement_rate": best_dept[1]["placement_rate"] if best_dept else None
            },
            "worst_performing": {
                "department": worst_dept[0] if worst_dept else None,
                "placement_rate": worst_dept[1]["placement_rate"] if worst_dept else None
            }
        }