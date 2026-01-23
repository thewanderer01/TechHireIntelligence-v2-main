def calculate_ats_score(resume_skills, job_skills):
    if not job_skills:
        return 0

    match_count = 0
    for skill in job_skills:
        if skill.lower() in resume_skills:
            match_count += 1

    return int((match_count / len(job_skills)) * 100)
