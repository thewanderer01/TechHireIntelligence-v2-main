from typing import List, Dict

ROLE_SKILL_MAP = {
    "full_stack_developer": [
        "html", "css", "javascript", "react", "node", "sql", "git", "rest api"
    ],
    "backend_developer": [
        "python", "java", "sql", "api", "jwt", "node"
    ],
    "frontend_developer": [
        "html", "css", "javascript", "react"
    ],
    "data_scientist": [
        "python", "sql", "pandas", "numpy", "machine learning"
    ],
    "ml_engineer": [
        "python", "machine learning", "deep learning", "tensorflow"
    ],
}


def evaluate_role_fit(current_skills: List[str]) -> List[Dict]:
    current = set(s.strip().lower() for s in current_skills)
    results = []

    for role, role_skills in ROLE_SKILL_MAP.items():
        target = set(role_skills)
        matched = current.intersection(target)
        match_percentage = int((len(matched) / len(target)) * 100)

        results.append({
            "role": role,
            "match_percentage": match_percentage,
            "matched_skills": sorted(list(matched)),
            "missing_skills": sorted(list(target - matched)),
        })

    # Sort by best match
    return sorted(results, key=lambda x: x["match_percentage"], reverse=True)