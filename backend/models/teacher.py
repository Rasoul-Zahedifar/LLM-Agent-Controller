# backend/models/teacher.py
from typing import List, TypedDict, Optional

class Node(TypedDict):
    id: str
    title: str
    description: str
    why_required_for_next: str
    prerequisites: List[str]

class Edge(TypedDict):
    source: str
    target: str

class Learning(TypedDict):
    nodes: List[Node]
    edges: List[Edge]

class QuizQuestion(TypedDict):
    question: str
    options: List[str]
    answer_idx: str

class CourseMaterial(TypedDict):
    node_id: str
    title: str
    text: str
    quizzes: Optional[List[QuizQuestion]]