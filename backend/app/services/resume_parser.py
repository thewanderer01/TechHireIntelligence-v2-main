import fitz  # PyMuPDF
import re
import json
from typing import Dict, List, Optional
import spacy
from dateutil import parser as date_parser

class ResumeParser:
    def __init__(self):
        # Load NLP model for better parsing
        try:
            self.nlp = spacy.load("en_core_web_sm")
        except:
            self.nlp = None
        
        # Keywords for extraction
        self.section_keywords = {
            "education": ["education", "academic", "qualification", "degree", "university"],
            "experience": ["experience", "work", "employment", "professional"],
            "skills": ["skills", "technical skills", "competencies"],
            "projects": ["projects", "academic projects"],
            "certifications": ["certifications", "certificate", "license"]
        }
    
    def parse_resume(self, file_path: str) -> Dict:
        """Parse resume and extract structured data"""
        raw_text = self.extract_text_from_pdf(file_path)
        if not raw_text:
            return {"raw_text": "", "error": "Failed to extract text"}
        
        parsed_data = {
            "raw_text": raw_text,
            "full_name": self.extract_name(raw_text),
            "email": self.extract_email(raw_text),
            "phone": self.extract_phone(raw_text),
            "education": self.extract_education(raw_text),
            "experience": self.extract_experience(raw_text),
            "skills": self.extract_skills(raw_text),
            "projects": self.extract_projects(raw_text),
            "certifications": self.extract_certifications(raw_text),
            "achievements": self.extract_achievements(raw_text),
            "cgpa": self.extract_cgpa(raw_text),
            "university": self.extract_university(raw_text),
            "branch": self.extract_branch(raw_text),
            "passing_year": self.extract_passing_year(raw_text),
            "total_experience": self.calculate_total_experience(raw_text)
        }
        
        return parsed_data
    
    def extract_text_from_pdf(self, file_path: str) -> Optional[str]:
        """Extract text from PDF file"""
        try:
            doc = fitz.open(file_path)
            text = ""
            for page in doc:
                text += page.get_text("text")
            doc.close()
            return text.strip()
        except:
            return None
    
    def extract_name(self, text: str) -> Optional[str]:
        """Extract candidate name using NLP or pattern matching"""
        lines = text.split('\n')
        for line in lines[:10]:  # Check first 10 lines
            line = line.strip()
            if len(line.split()) >= 2 and len(line.split()) <= 4:
                # Basic name validation
                if re.search(r'[A-Z][a-z]+ [A-Z][a-z]+', line):
                    return line
        return None
    
    def extract_email(self, text: str) -> Optional[str]:
        """Extract email address"""
        email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
        match = re.search(email_pattern, text)
        return match.group(0) if match else None
    
    def extract_phone(self, text: str) -> Optional[str]:
        """Extract phone number"""
        phone_patterns = [
            r'\b\d{10}\b',
            r'\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b',
            r'\b\+\d{1,3}[-.\s]?\d{10}\b'
        ]
        for pattern in phone_patterns:
            match = re.search(pattern, text)
            if match:
                return match.group(0)
        return None
    
    def extract_education(self, text: str) -> List[Dict]:
        """Extract education details"""
        education = []
        lines = text.split('\n')
        
        edu_keywords = ["university", "college", "institute", "bachelor", "master", 
                       "phd", "b.tech", "m.tech", "b.e", "m.e", "degree"]
        
        for i, line in enumerate(lines):
            if any(keyword in line.lower() for keyword in edu_keywords):
                edu_record = {
                    "institution": line.strip(),
                    "degree": self.extract_degree(line),
                    "year": self.extract_year_from_line(line),
                    "grade": self.extract_grade_from_line(line)
                }
                education.append(edu_record)
        
        return education
    
    def extract_experience(self, text: str) -> List[Dict]:
        """Extract work experience"""
        experience = []
        lines = text.split('\n')
        
        exp_pattern = r'(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4})\b'
        
        for i, line in enumerate(lines):
            if re.search(exp_pattern, line.lower()):
                exp_record = {
                    "company": self.extract_company_name(line),
                    "position": self.extract_position(line),
                    "duration": self.extract_duration(line),
                    "description": lines[i+1] if i+1 < len(lines) else ""
                }
                experience.append(exp_record)
        
        return experience
    
    def extract_skills(self, text: str) -> List[str]:
        """Extract skills from text"""
        skills = []
        
        # Common technical skills
        tech_skills = [
            "python", "java", "javascript", "react", "node", "sql", "mongodb",
            "aws", "docker", "kubernetes", "machine learning", "data analysis",
            "html", "css", "angular", "vue", "django", "flask", "fastapi",
            "git", "github", "jenkins", "ci/cd", "rest api", "graphql",
            "tableau", "power bi", "excel", "nosql", "postgresql", "mysql"
        ]
        
        text_lower = text.lower()
        for skill in tech_skills:
            if skill in text_lower:
                skills.append(skill.title())
        
        return list(set(skills))[:20]  # Return unique skills, max 20
    
    def extract_projects(self, text: str) -> List[Dict]:
        """Extract project details"""
        projects = []
        lines = text.split('\n')
        
        for i, line in enumerate(lines):
            line_lower = line.lower()
            if any(keyword in line_lower for keyword in ["project", "developed", "built", "created"]):
                if len(line.strip()) > 10:  # Not too short
                    project = {
                        "name": line.strip(),
                        "description": lines[i+1] if i+1 < len(lines) else ""
                    }
                    projects.append(project)
        
        return projects[:5]  # Return max 5 projects
    
    def extract_certifications(self, text: str) -> List[str]:
        """Extract certifications"""
        certifications = []
        lines = text.split('\n')
        
        cert_keywords = ["certified", "certification", "certificate", "aws", "azure", 
                        "google cloud", "oracle", "cisco", "pmp", "scrum"]
        
        for line in lines:
            if any(keyword in line.lower() for keyword in cert_keywords):
                certifications.append(line.strip())
        
        return certifications
    
    def extract_achievements(self, text: str) -> List[str]:
        """Extract achievements"""
        achievements = []
        lines = text.split('\n')
        
        for line in lines:
            line_lower = line.lower()
            if any(keyword in line_lower for keyword in ["achievement", "award", "winner", "recognition"]):
                achievements.append(line.strip())
        
        return achievements
    
    def extract_cgpa(self, text: str) -> Optional[float]:
        """Extract CGPA"""
        cgpa_patterns = [
            r'CGPA[:\s]*(\d+\.\d+)',
            r'GPA[:\s]*(\d+\.\d+)',
            r'(\d+\.\d+)\s*CGPA',
            r'(\d+\.\d+)\s*GPA'
        ]
        
        for pattern in cgpa_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                try:
                    return float(match.group(1))
                except:
                    continue
        
        # Look for percentage
        perc_pattern = r'(\d+\.?\d*)\s*%'
        match = re.search(perc_pattern, text)
        if match:
            try:
                percentage = float(match.group(1))
                # Convert percentage to CGPA (approximate)
                if percentage >= 90:
                    return 9.0
                elif percentage >= 80:
                    return 8.0
                elif percentage >= 70:
                    return 7.0
                elif percentage >= 60:
                    return 6.0
            except:
                pass
        
        return None
    
    def extract_university(self, text: str) -> Optional[str]:
        """Extract university name"""
        university_keywords = ["university", "institute", "college", "iit", "nit", "iiit"]
        
        for line in text.split('\n'):
            if any(keyword in line.lower() for keyword in university_keywords):
                return line.strip()
        
        return None
    
    def extract_branch(self, text: str) -> Optional[str]:
        """Extract branch/stream"""
        branches = [
            "computer science", "electrical", "mechanical", "civil", "electronics",
            "information technology", "ai", "data science", "software engineering"
        ]
        
        for line in text.split('\n'):
            line_lower = line.lower()
            for branch in branches:
                if branch in line_lower:
                    return branch.title()
        
        return None
    
    def extract_passing_year(self, text: str) -> Optional[int]:
        """Extract passing year"""
        year_pattern = r'(?:20\d{2}|19\d{2})'
        years = re.findall(year_pattern, text)
        
        if years:
            # Assuming the latest year is passing year
            return max(map(int, years))
        
        return None
    
    def calculate_total_experience(self, text: str) -> float:
        """Calculate total work experience in years"""
        # This is a simplified version
        exp_keywords = ["experience", "worked", "years", "months"]
        count = 0
        
        for line in text.split('\n'):
            line_lower = line.lower()
            if any(keyword in line_lower for keyword in exp_keywords):
                # Look for numbers in the line
                numbers = re.findall(r'\d+\.?\d*', line)
                if numbers:
                    try:
                        count += sum(map(float, numbers)) / 12  # Convert months to years
                    except:
                        pass
        
        return round(count, 1)
    
    def extract_degree(self, text: str) -> Optional[str]:
        """Extract degree from text"""
        degrees = ["b.tech", "m.tech", "b.e", "m.e", "bachelor", "master", "phd", "diploma"]
        
        for degree in degrees:
            if degree in text.lower():
                return degree.upper()
        
        return None
    
    def extract_year_from_line(self, text: str) -> Optional[str]:
        """Extract year from line"""
        year_pattern = r'(?:20\d{2}|19\d{2})'
        match = re.search(year_pattern, text)
        return match.group(0) if match else None
    
    def extract_grade_from_line(self, text: str) -> Optional[str]:
        """Extract grade from line"""
        grade_pattern = r'(\d+\.\d+)\s*(?:CGPA|GPA|%)'
        match = re.search(grade_pattern, text, re.IGNORECASE)
        return match.group(1) if match else None
    
    def extract_company_name(self, text: str) -> Optional[str]:
        """Extract company name from experience line"""
        # Simple extraction - take first few words before dates
        words = text.split()
        company_words = []
        date_pattern = r'\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{4})\b'
        
        for word in words:
            if re.search(date_pattern, word, re.IGNORECASE):
                break
            company_words.append(word)
        
        return " ".join(company_words) if company_words else None
    
    def extract_position(self, text: str) -> Optional[str]:
        """Extract position from experience line"""
        # Look for common position keywords
        positions = ["developer", "engineer", "analyst", "manager", "intern", "associate"]
        
        for word in text.split():
            word_lower = word.lower()
            for pos in positions:
                if pos in word_lower:
                    return word
        
        return None
    
    def extract_duration(self, text: str) -> Optional[str]:
        """Extract duration from experience line"""
        duration_pattern = r'(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b.*?\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b.*?\bPresent\b)'
        match = re.search(duration_pattern, text, re.IGNORECASE)
        return match.group(0) if match else None