from app.core.database import Base, engine
from app.models.interview_question import InterviewQuestion
# Ensure other models are imported so relationships resolve if needed
from app.models.user import User
from app.models.job_description import JobDescription

def create_table():
    print("Creating interview_questions table...")
    InterviewQuestion.__table__.create(bind=engine)
    print("Table created successfully.")

if __name__ == "__main__":
    create_table()
