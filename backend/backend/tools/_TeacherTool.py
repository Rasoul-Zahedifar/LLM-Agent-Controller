from common.prompts import teacher as tPrompt 
from models.teacher import Learning, CourseMaterial, Node

def validate_learning_path(learning: Learning) -> bool:
    node_ids = {node["id"] for node in learning["nodes"]}

    if len(node_ids) != len(learning["nodes"]):
        return False

    for edge in learning["edges"]:
        if edge["source"] not in node_ids or edge["target"] not in node_ids:
            return False

    for node in learning["nodes"]:
        for prereq in node["prerequisites"]:
            if prereq not in node_ids:
                return False

    graph = {nid: [] for nid in node_ids}
    for edge in learning["edges"]:
        graph[edge["source"]].append(edge["target"])

    visited, stack = set(), set()

    def has_cycle(n):
        if n in stack:
            return True
        if n in visited:
            return False
        visited.add(n)
        stack.add(n)
        for nxt in graph[n]:
            if has_cycle(nxt):
                return True
        stack.remove(n)
        return False

    return not any(has_cycle(n) for n in node_ids)

def create_learning_path(
    llm_instance,
    user_query: str,
    max_retries: int = 3
) -> Learning:
    structured_llm = llm_instance.with_structured_output(Learning)

    prompt = tPrompt.LEARNING_PATH + "\n\n" + f"Create a learning path for the this user query: {user_query}"

    last_error = None

    for _ in range(max_retries):
        try:
            result: Learning = structured_llm.invoke(prompt)
            if validate_learning_path(result):
                return result

            last_error = "Validation failed (invalid DAG or references)."

        except Exception as e:
            last_error = str(e)

    raise RuntimeError(
        f"Failed to generate a valid learning path after {max_retries} attempts. "
        f"Last error: {last_error}"
    )


def validate_course_material(material: CourseMaterial) -> bool:
    quizzes = material.get("quizzes", [])
    for quiz in quizzes:
        options = quiz.get("options")
        if not options or len(options) != 4:
            return False
        answerIndex = float(quiz.get("answer_idx", -1))
        if answerIndex > 3 or answerIndex < 0:
            return False

    return True

def get_course_material(
    llm_instance,
    node: Node,
    max_retries: int = 3
) -> CourseMaterial:
    structured_llm = llm_instance.with_structured_output(CourseMaterial)

    prompt = (tPrompt.COURSE_GENERATION +
              "\n\n" +
              f"""
              Node information:
                Title: {node['title']}
                Description: {node['description']}
                """)

    last_error = None
    for _ in range(max_retries):
        try:
            result: CourseMaterial = structured_llm.invoke(prompt)
            if validate_course_material(result):
                result["node_id"] = node["id"]
                result["title"] = node["title"]
                return result

            last_error = "Validation failed (missing depth, example, or quiz)."

        except Exception as e:
            last_error = str(e)

    raise RuntimeError(
        f"Failed to generate valid course material after {max_retries} attempts. "
        f"Last error: {last_error}"
    )
