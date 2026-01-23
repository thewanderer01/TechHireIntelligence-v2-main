from typing import Dict, List, Tuple
import numpy as np
from datetime import datetime

class PlacementMatcher:
    def __init__(self):
        self.skill_weights = {
            "required": 0.6,
            "preferred": 0.3,
            "bonus": 0.1
        }
    
    def check_eligibility(self, resume: dict, job: dict) -> bool:
        """Check if student meets basic eligibility criteria"""
        # Check CGPA
        if job.get("min_cgpa") and resume.get("cgpa"):
            if resume["cgpa"] < job["min_cgpa"]:
                return False
        
        # Check passing year
        if job.get("passing_year") and resume.get("passing_year"):
            if resume["passing_year"] > int(job["passing_year"]):
                return False
        
        # Check branch eligibility
        if job.get("eligible_branches") and resume.get("branch"):
            resume_branch = resume["branch"].lower()
            allowed_branches = [b.lower() for b in job["eligible_branches"]]
            # Fuzzy match: check if any allowed branch is part of resume branch or vice-versa
            match_found = False
            for allowed in allowed_branches:
                if allowed in resume_branch or resume_branch in allowed:
                    match_found = True
                    break
            
            if not match_found:
                return False
        
        # Check experience
        if job.get("experience_required") and resume.get("total_experience"):
            exp_required = self.parse_experience_requirement(job["experience_required"])
            if resume["total_experience"] < exp_required:
                return False
        
        return True
    
    def calculate_match_score(self, resume: dict, job: dict) -> Dict:
        """Calculate comprehensive match score between resume and job"""
        scores = {}
        
        # Skill matching (60%)
        skill_score = self.match_skills(resume.get("skills", []), 
                                       job.get("required_skills", []), 
                                       job.get("preferred_skills", []))
        scores["skill_match"] = skill_score
        
        # Education matching (20%)
        edu_score = self.match_education(resume.get("education", []), job)
        scores["education"] = edu_score
        
        # Experience matching (15%)
        exp_score = self.match_experience(resume.get("experience", []), 
                                         resume.get("total_experience", 0), 
                                         job)
        scores["experience"] = exp_score
        
        # Resume quality (5%)
        quality_score = self.assess_resume_quality(resume)
        scores["quality"] = quality_score
        
        # Overall weighted score
        overall = (
            skill_score * 0.6 +
            edu_score * 0.2 +
            exp_score * 0.15 +
            quality_score * 0.05
        )
        
        return {
            "overall": round(overall, 2),
            "skill_match": round(skill_score, 2),
            "breakdown": scores
        }
    
    def match_skills(self, resume_skills: List[str], 
                    required_skills: List[str], 
                    preferred_skills: List[str]) -> float:
        """Match skills with weighted scoring"""
        if not required_skills:
            return 0.0
        
        resume_skills_lower = [s.lower() for s in resume_skills]
        required_skills_lower = [s.lower() for s in required_skills]
        preferred_skills_lower = [s.lower() for s in preferred_skills] if preferred_skills else []
        
        # Count matches
        required_matches = sum(1 for skill in required_skills_lower 
                              if skill in resume_skills_lower)
        preferred_matches = sum(1 for skill in preferred_skills_lower 
                               if skill in resume_skills_lower)
        
        # Calculate scores
        required_score = (required_matches / len(required_skills_lower)) * self.skill_weights["required"]
        preferred_score = (preferred_matches / max(len(preferred_skills_lower), 1)) * self.skill_weights["preferred"]
        
        # Bonus for extra relevant skills
        bonus_skills = set(resume_skills_lower) - set(required_skills_lower) - set(preferred_skills_lower)
        bonus_score = min(len(bonus_skills) * 0.02, self.skill_weights["bonus"])
        
        total_score = required_score + preferred_score + bonus_score
        
        return min(total_score, 1.0) * 100  # Convert to percentage
    
    def match_education(self, education: List[Dict], job: dict) -> float:
        """Match education qualifications"""
        if not education:
            return 50.0  # Default score if no education info
        
        scores = []
        
        for edu in education:
            score = 50  # Base score
            
            # University reputation (simplified)
            university = edu.get("institution", "").lower()
            if any(keyword in university for keyword in ["iit", "nit", "iiit", "bits"]):
                score += 20
            elif "university" in university or "institute" in university:
                score += 10
            
            # CGPA/grade
            grade = edu.get("grade")
            if grade:
                try:
                    cgpa = float(grade)
                    if cgpa >= 8.0:
                        score += 20
                    elif cgpa >= 7.0:
                        score += 10
                except:
                    pass
            
            scores.append(score)
        
        return min(max(scores) if scores else 50, 100)
    
    def match_experience(self, experience: List[Dict], 
                        total_experience: float, 
                        job: dict) -> float:
        """Match work experience"""
        if not experience:
            return 30.0  # Default for freshers
        
        score = 30  # Base score for having experience
        
        # Add points based on total experience
        if total_experience >= 3:
            score += 40
        elif total_experience >= 2:
            score += 30
        elif total_experience >= 1:
            score += 20
        elif total_experience > 0:
            score += 10
        
        # Quality of experience (check for relevant roles)
        relevant_keywords = ["developer", "engineer", "analyst", "intern"]
        for exp in experience:
            position = exp.get("position", "").lower()
            if any(keyword in position for keyword in relevant_keywords):
                score += 10
                break
        
        return min(score, 100)
    
    def assess_resume_quality(self, resume: dict) -> float:
        """Assess overall resume quality"""
        score = 50  # Base score
        
        # Check completeness
        completeness_items = 0
        if resume.get("full_name"):
            completeness_items += 1
        if resume.get("email"):
            completeness_items += 1
        if resume.get("education"):
            completeness_items += 1
        if resume.get("skills"):
            completeness_items += 1
        if resume.get("experience"):
            completeness_items += 1
        
        score += (completeness_items / 5) * 30
        
        # Bonus for projects/certifications
        if resume.get("projects"):
            score += 10
        if resume.get("certifications"):
            score += 10
        
        return min(score, 100)
    
    def parse_experience_requirement(self, requirement: str) -> float:
        """Parse experience requirement string to years"""
        if "fresher" in requirement.lower():
            return 0.0
        elif "0-1" in requirement or "0 to 1" in requirement:
            return 0.5
        elif "1-2" in requirement or "1 to 2" in requirement:
            return 1.5
        elif "2-3" in requirement or "2 to 3" in requirement:
            return 2.5
        elif "3+" in requirement or "3 and above" in requirement:
            return 3.0
        else:
            # Try to extract number
            numbers = re.findall(r'\d+', requirement)
            if numbers:
                return float(numbers[0])
        return 0.0