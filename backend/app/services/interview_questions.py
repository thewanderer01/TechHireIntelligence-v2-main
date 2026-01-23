from typing import List, Dict, Literal

InterviewType = Literal["technical", "behavioral"]

# 👇 Many different names → one core role
ROLE_ALIASES: Dict[str, str] = {
    # Full stack variants
    "full_stack_developer": "full_stack_developer",
    "mern_developer": "full_stack_developer",
    "mean_developer": "full_stack_developer",

    # Backend variants
    "backend_developer": "backend_developer",
    "java_developer": "backend_developer",
    "spring_boot_developer": "backend_developer",
    "python_backend_developer": "backend_developer",

    # Frontend variants
    "frontend_developer": "frontend_developer",
    "react_developer": "frontend_developer",
    "angular_developer": "frontend_developer",

    # Data / ML
    "data_scientist": "data_scientist",
    "data_analyst": "data_scientist",
    "ml_engineer": "ml_engineer",
    "machine_learning_engineer": "ml_engineer",
}


def normalize_role(role: str) -> str | None:
    return ROLE_ALIASES.get(role.strip().lower())


# 👇 Main question bank (ALL QUESTIONS UPDATED & MERGED)
QUESTION_BANK: Dict[str, Dict[InterviewType, List[dict]]] = {

    # --------------------------------------------------------------------------
    # FULL STACK DEVELOPER
    # --------------------------------------------------------------------------
    "full_stack_developer": {
        "technical": [
            {
                "id": "fs_t1",
                "question": "Explain CSR, SSR and SSG with examples.",
                "keywords": ["csr", "ssr", "ssg", "react", "next.js", "seo"],
                "ideal_points": [
                    "CSR renders UI in browser.",
                    "SSR sends pre-rendered HTML.",
                    "SSG generates static HTML.",
                    "SSR/SSG → better SEO & performance."
                ],
            },
            {
                "id": "fs_t2",
                "question": "What are REST APIs and how to design CRUD endpoints?",
                "keywords": ["rest", "crud", "http verbs", "status codes"],
                "ideal_points": [
                    "REST is resource-based.",
                    "CRUD → GET, POST, PUT, DELETE.",
                    "Example: /todos, /todos/{id}.",
                ],
            },
            {
                "id": "fs_t3",
                "question": "Difference between authentication and authorization?",
                "keywords": ["authentication", "authorization", "jwt", "session"],
                "ideal_points": [
                    "AuthN = identity verification.",
                    "AuthZ = permissions.",
                    "Example: login vs admin actions."
                ],
            },
            {
                "id": "fs_t4",
                "question": "What is MVC architecture?",
                "keywords": ["model", "view", "controller"],
                "ideal_points": [
                    "Model = data.",
                    "View = UI.",
                    "Controller = request handling."
                ],
            },
            {
                "id": "fs_t5",
                "question": "What is event loop in JavaScript?",
                "keywords": ["event loop", "call stack", "async", "promises"],
                "ideal_points": [
                    "JS is single-threaded.",
                    "Event loop manages async tasks.",
                    "Call stack ↔ callback queue."
                ],
            },
            {
                "id": "fs_t6",
                "question": "Explain microservices architecture.",
                "keywords": ["microservices", "monolith", "scalability"],
                "ideal_points": [
                    "Microservices = independent services.",
                    "Better scaling, deployment.",
                ],
            },
            {
                "id": "fs_t7",
                "question": "What is CORS and why is it needed?",
                "keywords": ["cors", "headers", "origin", "browser"],
                "ideal_points": [
                    "Browser security mechanism.",
                    "Allows cross-origin requests.",
                ],
            },
            {
                "id": "fs_t8",
                "question": "SQL vs NoSQL?",
                "keywords": ["sql", "nosql", "tables", "collections"],
                "ideal_points": [
                    "SQL = structured, relational.",
                    "NoSQL = flexible, scalable."
                ],
            },
        ],
        "behavioral": [
            {
                "id": "fs_b1",
                "question": "Tell me about a bug you solved.",
                "keywords": ["debugging", "root cause"],
                "ideal_points": [
                    "Explain context.",
                    "Debugging steps.",
                    "Learning outcome.",
                ],
            },
            {
                "id": "fs_b2",
                "question": "Describe a time you learned tech quickly.",
                "keywords": ["learning", "documentation"],
                "ideal_points": [
                    "Reason for learning.",
                    "Approach taken.",
                ],
            },
            {
                "id": "fs_b3",
                "question": "Describe a team conflict you resolved.",
                "keywords": ["communication", "teamwork"],
                "ideal_points": [
                    "Explain conflict.",
                    "Your actions.",
                ],
            },
            {
                "id": "fs_b4",
                "question": "Project you are proud of.",
                "keywords": ["project", "impact"],
                "ideal_points": [
                    "Goal → challenge → impact."
                ],
            },
        ],
    },

    # --------------------------------------------------------------------------
    # BACKEND DEVELOPER
    # --------------------------------------------------------------------------
    "backend_developer": {
        "technical": [
            {
                "id": "be_t1",
                "question": "REST vs GraphQL?",
                "keywords": ["rest", "graphql", "overfetching"],
                "ideal_points": [
                    "REST → multiple endpoints.",
                    "GraphQL → single endpoint, flexible queries.",
                ],
            },
            {
                "id": "be_t2",
                "question": "What is an ORM?",
                "keywords": ["orm", "sql", "abstraction"],
                "ideal_points": [
                    "Maps tables to objects.",
                    "Pros: productivity.",
                    "Cons: performance trade-off."
                ],
            },
            {
                "id": "be_t3",
                "question": "Explain ACID properties.",
                "keywords": ["acid", "atomicity", "consistency"],
                "ideal_points": [
                    "Ensures reliable transactions.",
                ],
            },
            {
                "id": "be_t4",
                "question": "When to use Redis?",
                "keywords": ["redis", "cache", "latency"],
                "ideal_points": [
                    "In-memory caching.",
                    "Fast session storage.",
                ],
            },
            {
                "id": "be_t5",
                "question": "Explain load balancing.",
                "keywords": ["load balancing", "traffic"],
                "ideal_points": [
                    "Distribute traffic across servers.",
                ],
            },
            {
                "id": "be_t6",
                "question": "What is JWT?",
                "keywords": ["jwt", "authentication", "token"],
                "ideal_points": [
                    "Token-based auth.",
                ],
            },
        ],
        "behavioral": [
            {
                "id": "be_b1",
                "question": "Talk about an API design decision.",
                "keywords": ["scalability", "design"],
                "ideal_points": [
                    "Problem → decision → impact.",
                ],
            },
            {
                "id": "be_b2",
                "question": "How did you optimize backend performance?",
                "keywords": ["optimization", "performance"],
                "ideal_points": [
                    "Identify bottleneck.",
                    "Optimize queries or caching."
                ],
            },
        ],
    },

    # --------------------------------------------------------------------------
    # FRONTEND DEVELOPER
    # --------------------------------------------------------------------------
    "frontend_developer": {
        "technical": [
            {
                "id": "fe_t1",
                "question": "What is the Virtual DOM?",
                "keywords": ["virtual dom", "react"],
                "ideal_points": [
                    "In-memory DOM.",
                    "Efficient diffing."
                ],
            },
            {
                "id": "fe_t2",
                "question": "State vs Props?",
                "keywords": ["state", "props"],
                "ideal_points": [
                    "Props = external readonly.",
                    "State = internal mutable."
                ],
            },
            {
                "id": "fe_t3",
                "question": "Explain React hooks: useState & useEffect.",
                "keywords": ["hooks", "useState", "useEffect"],
                "ideal_points": [
                    "useState → state.",
                    "useEffect → side effects."
                ],
            },
            {
                "id": "fe_t4",
                "question": "Flexbox vs Grid?",
                "keywords": ["flexbox", "grid", "layout"],
                "ideal_points": [
                    "Flex = 1D layout.",
                    "Grid = 2D layout."
                ],
            },
            {
                "id": "fe_t5",
                "question": "Debouncing vs Throttling?",
                "keywords": ["debounce", "throttle"],
                "ideal_points": [
                    "Debounce waits for pause.",
                    "Throttle fires at intervals."
                ],
            },
        ],
        "behavioral": [
            {
                "id": "fe_b1",
                "question": "Tell me about fixing an accessibility issue.",
                "keywords": ["accessibility", "a11y"],
                "ideal_points": [
                    "Explain issue.",
                    "Fix + impact."
                ],
            }
        ],
    },

    # --------------------------------------------------------------------------
    # DATA SCIENTIST
    # --------------------------------------------------------------------------
    "data_scientist": {
        "technical": [
            {
                "id": "ds_t1",
                "question": "Supervised vs Unsupervised learning?",
                "keywords": ["supervised", "unsupervised"],
                "ideal_points": [
                    "Supervised → labeled.",
                    "Unsupervised → patterns."
                ],
            },
            {
                "id": "ds_t2",
                "question": "What is overfitting?",
                "keywords": ["overfitting", "underfitting"],
                "ideal_points": [
                    "Overfit = memorize.",
                ],
            },
            {
                "id": "ds_t3",
                "question": "Explain L1 vs L2 regularization.",
                "keywords": ["l1", "l2", "regularization"],
                "ideal_points": [
                    "Prevents overfitting.",
                ],
            },
            {
                "id": "ds_t4",
                "question": "Precision, recall & F1 score?",
                "keywords": ["precision", "recall", "f1"],
                "ideal_points": [
                    "Precision = correctness.",
                    "Recall = completeness."
                ],
            },
            {
                "id": "ds_t5",
                "question": "What is PCA?",
                "keywords": ["pca", "dimension reduction"],
                "ideal_points": [
                    "Reduces features.",
                ],
            },
        ],
        "behavioral": [
            {
                "id": "ds_b1",
                "question": "Model failed in production—what happened?",
                "keywords": ["data drift", "production"],
                "ideal_points": [
                    "Explain mismatch in data.",
                ],
            },
            {
                "id": "ds_b2",
                "question": "Data cleaning challenge you solved.",
                "keywords": ["cleaning", "missing values"],
                "ideal_points": [
                    "Describe messy data.",
                ],
            },
        ],
    },

    # --------------------------------------------------------------------------
    # ML ENGINEER
    # --------------------------------------------------------------------------
    "ml_engineer": {
        "technical": [
            {
                "id": "ml_t1",
                "question": "Difference between Data Scientist & ML Engineer?",
                "keywords": ["deployment", "pipelines"],
                "ideal_points": [
                    "DS = modeling.",
                    "MLE = deployment."
                ],
            },
            {
                "id": "ml_t2",
                "question": "Batch vs Real-time model deployment?",
                "keywords": ["deployment", "latency"],
                "ideal_points": [
                    "Batch = periodic.",
                    "Realtime = low latency."
                ],
            },
            {
                "id": "ml_t3",
                "question": "What is MLOps?",
                "keywords": ["mlops", "ci/cd"],
                "ideal_points": [
                    "Pipelines + automation."
                ],
            },
            {
                "id": "ml_t4",
                "question": "Explain model drift.",
                "keywords": ["model drift", "data drift"],
                "ideal_points": [
                    "Distribution change.",
                ],
            },
        ],
        "behavioral": [
            {
                "id": "ml_b1",
                "question": "Tell me about deploying a model.",
                "keywords": ["deployment", "pipeline"],
                "ideal_points": [
                    "Problem → deployment → monitoring."
                ],
            },
        ],
    },
}


# --------------------------------------------------------------------------
# Utility functions
# --------------------------------------------------------------------------
def get_questions_for_role(role: str, interview_type: InterviewType) -> List[dict]:
    core_role = normalize_role(role)
    if not core_role:
        return []
    return QUESTION_BANK.get(core_role, {}).get(interview_type, [])


def get_question_by_id(role: str, interview_type: InterviewType, qid: str) -> dict | None:
    questions = get_questions_for_role(role, interview_type)
    for q in questions:
        if q["id"] == qid:
            return q
    return None
