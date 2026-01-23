from typing import Dict, List

# Skill → project ideas
SKILL_PROJECT_MAP: Dict[str, List[str]] = {
    "html": ["Personal Portfolio Website"],
    "css": ["Responsive Landing Page"],
    "javascript": ["Weather App using Public API"],
    "react": ["React Dashboard with API integration"],
    "node": ["REST API using Node & Express"],
    "sql": ["Library Management Database Design"],
    "git": ["Version-controlled project with GitHub"],
    "rest api": ["CRUD API with authentication"],
    "python": ["Data analysis script using Pandas"],
    "machine learning": ["ML model for house price prediction"],
}

# Skill → certifications
SKILL_CERT_MAP: Dict[str, List[str]] = {
    "react": ["Meta Front-End Developer Certificate"],
    "node": ["Backend Development with Node.js (Coursera)"],
    "sql": ["SQL for Data Science (Coursera)"],
    "python": ["Python for Everybody (Coursera)"],
    "machine learning": ["Machine Learning by Andrew Ng"],
    "aws": ["AWS Cloud Practitioner"],
}


def generate_recommendations(missing_skills: List[str]) -> Dict:
    projects = []
    certifications = []

    for skill in missing_skills:
        key = skill.lower()
        if key in SKILL_PROJECT_MAP:
            projects.extend(SKILL_PROJECT_MAP[key])
        if key in SKILL_CERT_MAP:
            certifications.extend(SKILL_CERT_MAP[key])

    return {
        "projects": list(dict.fromkeys(projects)),
        "certifications": list(dict.fromkeys(certifications)),
    }
