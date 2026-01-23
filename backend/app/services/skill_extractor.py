import re

# Simple skill database (expand later)
SKILL_KEYWORDS = [
    "python", "java", "c++", "javascript", "react", "node",
    "sql", "mysql", "mongodb", "aws", "html", "css",
    "fastapi", "django", "flask", "machine learning",
    "deep learning", "nlp", "ai", "data analysis"
]

def extract_skills_from_text(text: str):
    if not text:
        return []

    found = []
    text_lower = text.lower()

    for skill in SKILL_KEYWORDS:
        pattern = r"\b" + re.escape(skill.lower()) + r"\b"
        if re.search(pattern, text_lower):
            found.append(skill)

    return list(set(found))
