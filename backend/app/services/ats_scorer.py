
def calculate_ats_score(parsed_text, job_title, job_description, job_responsibilities=None):
    """
    Calculates ATS Relevance Score (0-100) based on Resume Text vs Job Details.
    
    Logic:
    1. Job Title Match (30% weight)
    2. Keywords Match (50% weight)
    3. Content Length Heuristic (20% weight)
    """
    relevance_score = 0.0
    try:
        if not parsed_text:
            return 0.0

        # Basic Keyword Matching Logic
        resume_text_lower = parsed_text.lower()
        
        # Heuristics:
        # 1. Job Title Match (High Weight)
        max_score = 0
        score = 0
        
        # Title Match (30%)
        title = (job_title or "").lower()
        if title:
            max_score += 30
            if title in resume_text_lower:
                score += 30
            else:
                # Partial match?
                words = title.split()
                matches = sum(1 for w in words if len(w) > 2 and w in resume_text_lower)
                if matches > 0:
                    score += (matches / len(words)) * 30
        
        # 2. Key Skills Match (50%)
        # Extract skills from job description or requirements
        # We'll assume some basic tech keywords if structured skills missing
        common_tech = ["python", "java", "javascript", "react", "node", "sql", "aws", "docker", "communication", "team", "analysis", "design", "c++", "c#", "html", "css", "git", "linux", "agile", "scrum", "finance", "marketing", "sales"]
        
        job_text = ((job_description or "") + " " + (job_responsibilities or "")).lower()
        job_keywords = [kw for kw in common_tech if kw in job_text]
        
        if job_keywords:
            max_score += 50
            matches = sum(1 for kw in job_keywords if kw in resume_text_lower)
            score += (matches / len(job_keywords)) * 50
        else:
            # If no keywords found in job, give generous base score
            max_score += 50
            score += 25 # Assume average fit
            
        # 3. Experience / Length Heuristic (20%)
        max_score += 20
        if len(parsed_text) > 500: # Reasonable length
            score += 20
        elif len(parsed_text) > 200:
            score += 10
            
        # Calculate Final
        if max_score > 0:
            relevance_score = (score / max_score) * 100
        else:
            relevance_score = 40.0 # Default fallback
            
        # Cap
        if relevance_score > 98: relevance_score = 98

        return round(relevance_score, 1)

    except Exception as e:
        print(f"ATS Scoring calculation error: {e}")
        return 0.0
