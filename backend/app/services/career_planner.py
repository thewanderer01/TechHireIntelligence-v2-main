from typing import List, Dict

# Simple mapping: target role -> required skills
ROLE_SKILLS: Dict[str, List[str]] = {
    "full_stack_developer": [
        "html", "css", "javascript", "react",
        "node", "sql", "git", "rest api"
    ],
    "backend_developer": [
        "python", "java", "node",
        "sql", "database design", "rest api", "git"
    ],
    "data_scientist": [
        "python", "numpy", "pandas",
        "sql", "machine learning", "statistics",
        "data visualization"
    ],
    "ml_engineer": [
        "python", "machine learning", "deep learning",
        "numpy", "pandas", "docker", "git"
    ],
    "frontend_developer": [
        "html", "css", "javascript", "react",
        "redux", "responsive design"
    ],
}


def get_target_skills_for_role(role_key: str) -> List[str]:
    role_key = role_key.lower().strip()
    return ROLE_SKILLS.get(role_key, [])


def normalize_skills(skills: List[str]) -> List[str]:
    cleaned = []
    for s in skills:
        if not s:
            continue
        s_clean = s.strip().lower()
        if s_clean and s_clean not in cleaned:
            cleaned.append(s_clean)
    return cleaned


def generate_learning_roadmap(
    current_skills: List[str],
    target_skills: List[str],
) -> Dict[str, List[str]]:
    current_set = set([s.lower() for s in current_skills])
    target_norm = [s.lower() for s in target_skills]

    missing = [s for s in target_norm if s not in current_set]

    if not missing:
        return {
            "30_days": [],
            "60_days": [],
            "90_days": [],
        }

    # Simple distribution: first third in 30 days, next in 60, remaining in 90
    n = len(missing)
    d1 = max(1, n // 3)
    d2 = max(1, (n - d1) // 2)

    roadmap = {
        "30_days": missing[:d1],
        "60_days": missing[d1:d1 + d2],
        "90_days": missing[d1 + d2:]
    }

    return roadmap
