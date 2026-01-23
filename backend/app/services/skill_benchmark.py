from typing import List, Dict


def benchmark_skills(
    current_skills: List[str],
    target_skills: List[str],
) -> Dict:
    current = set(s.lower() for s in current_skills)
    target = set(s.lower() for s in target_skills)

    matched = current.intersection(target)
    missing = target - current

    readiness = int((len(matched) / len(target)) * 100) if target else 0

    return {
        "readiness_percentage": readiness,
        "matched_skills": list(matched),
        "missing_skills": list(missing),
    }
