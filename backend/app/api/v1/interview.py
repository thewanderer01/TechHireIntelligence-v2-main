from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Literal

from app.services.interview_questions import (
    get_questions_for_role,
    get_question_by_id,
)
from app.services.interview_evaluator import evaluate_answer

router = APIRouter()

InterviewType = Literal["technical", "behavioral"]


class InterviewQuestion(BaseModel):
    id: str
    question: str


class QuestionListResponse(BaseModel):
    role: str
    interview_type: InterviewType
    questions: List[InterviewQuestion]


class EvaluateRequest(BaseModel):
    role: str
    interview_type: InterviewType
    question_id: str
    answer: str


class EvaluateResponse(BaseModel):
    score: int
    keyword_coverage: int
    length_score: int
    feedback: str
    missing_keywords: List[str]
    suggested_points: List[str]
    word_count: int


@router.get("/questions", response_model=QuestionListResponse)
def get_interview_questions(role: str, interview_type: InterviewType):
    questions = get_questions_for_role(role, interview_type)
    if not questions:
        raise HTTPException(
            status_code=404,
            detail=(
                "No questions found for this role/type. "
                "Try roles like full_stack_developer or data_scientist."
            ),
        )

    return QuestionListResponse(
        role=role,
        interview_type=interview_type,
        questions=[
            InterviewQuestion(id=q["id"], question=q["question"]) for q in questions
        ],
    )


@router.post("/evaluate", response_model=EvaluateResponse)
def evaluate_interview_answer(body: EvaluateRequest):
    question = get_question_by_id(body.role, body.interview_type, body.question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    result = evaluate_answer(
        body.answer,
        question["keywords"],
        question["ideal_points"],
    )

    return EvaluateResponse(**result)
