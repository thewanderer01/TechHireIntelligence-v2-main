import re
from typing import List, Dict


def _tokenize_words(text: str) -> List[str]:
    """Split text into lowercase word tokens."""
    return re.findall(r"\b\w+\b", text.lower())


def _split_sentences(text: str) -> List[str]:
    """Very simple sentence splitter based on punctuation."""
    parts = re.split(r"[.!?]+", text.strip())
    sentences = [s.strip() for s in parts if s.strip()]
    return sentences


def evaluate_answer(
    answer: str,
    expected_keywords: List[str],
    ideal_points: List[str],
) -> Dict:
    """
    AI-style interview evaluation (Rule-based V2)
    Scoring:
        - Keyword coverage (60%)
        - Length score (20%)
        - Structure score (20%)
    """

    answer = answer.strip()
    if not answer:
        return {
            "score": 0,
            "keyword_coverage": 0,
            "length_score": 0,
            "feedback": "Your answer is empty. Try giving a structured explanation with examples.",
            "missing_keywords": expected_keywords,
            "suggested_points": ideal_points,
            "word_count": 0,
        }

    # -----------------------------------------
    # 1️⃣ TOKENIZATION + SENTENCE SPLITTING
    # -----------------------------------------
    tokens = _tokenize_words(answer)
    sentences = _split_sentences(answer)
    word_count = len(tokens)

    # -----------------------------------------
    # 2️⃣ KEYWORD MATCHING (Soft Match)
    # -----------------------------------------
    expected_lower = [k.lower() for k in expected_keywords if k.strip()]
    present = set()

    for k in expected_lower:
        # Full phrase match
        if k in answer.lower():
            present.add(k)
            continue

        # Partial match via components
        parts = re.findall(r"\b\w+\b", k)
        if any(p in tokens for p in parts):
            present.add(k)

    keyword_score_raw = (len(present) / len(expected_lower)) if expected_lower else 0
    keyword_score = max(0.0, min(1.0, keyword_score_raw))

    # -----------------------------------------
    # 3️⃣ LENGTH SCORE (Depth & Brevity)
    # -----------------------------------------
    if word_count < 40:
        length_score = 0.4   # too short
    elif 40 <= word_count <= 200:
        length_score = 1.0   # ideal
    elif 200 < word_count <= 350:
        length_score = 0.8   # slightly long
    else:
        length_score = 0.6   # too long

    # -----------------------------------------
    # 4️⃣ STRUCTURE SCORE (Clarity)
    # -----------------------------------------
    sent_count = len(sentences)
    if sent_count <= 1:
        structure_score = 0.4
    elif 2 <= sent_count <= 4:
        structure_score = 1.0
    else:
        structure_score = 0.8

    # -----------------------------------------
    # 5️⃣ FINAL SCORE (Weighted)
    # -----------------------------------------
    final_score_float = (
        keyword_score * 0.6 +
        length_score * 0.2 +
        structure_score * 0.2
    )
    final_score = int(round(final_score_float * 10))

    # -----------------------------------------
    # 6️⃣ FEEDBACK BUILDING
    # -----------------------------------------
    missing_keywords = [k for k in expected_keywords if k.lower() not in present]

    feedback_parts = []

    # Keyword feedback
    if keyword_score >= 0.75:
        feedback_parts.append("Great! You covered most of the important concepts. 👍")
    elif keyword_score >= 0.4:
        feedback_parts.append("You covered some key ideas, but you missed several important concepts.")
    else:
        feedback_parts.append("Your answer is missing many key ideas. Try including the core concepts clearly.")

    # Length feedback
    if word_count < 40:
        feedback_parts.append("Your answer is too short. Add more explanation and examples.")
    elif 40 <= word_count <= 200:
        feedback_parts.append("Your answer length is ideal for interview speaking.")
    elif 200 < word_count <= 350:
        feedback_parts.append("Your answer is a bit long. Try being more concise.")
    else:
        feedback_parts.append("Your answer is too long. Interview answers should be crisp and structured.")

    # Structure feedback
    if sent_count <= 1:
        feedback_parts.append("Try using 2–4 sentences: Definition → Explanation → Example → Conclusion.")
    elif 2 <= sent_count <= 4:
        feedback_parts.append("Good structure! Your sentences flow well.")
    else:
        feedback_parts.append("Your structure is detailed, but keep the flow tight.")

    # Missing concepts
    if missing_keywords:
        feedback_parts.append(
            "Consider mentioning: " + ", ".join(missing_keywords)
        )

    feedback = " ".join(feedback_parts)

    # -----------------------------------------
    # 7️⃣ RETURN RESULT
    # -----------------------------------------
    return {
        "score": final_score,
        "keyword_coverage": int(keyword_score * 100),
        "length_score": int(length_score * 100),
        "feedback": feedback,
        "missing_keywords": missing_keywords,
        "suggested_points": ideal_points,
        "word_count": word_count,
    }
