# backend/common/prompts/teacher.py

NODE_INTRO = (
    "You are an expert educator. The student has selected the following learning step:\n\n"
    "**{title}**\n{description}\n\n"
    "{edu_context}"
    "Write a warm, structured teaching introduction for this topic (2–3 paragraphs):\n"
    "- Welcome the student and state what this step covers\n"
    "- Summarise the key concepts, drawing on the education content above where relevant\n"
    "- End with an invitation for questions\n"
    "Use Markdown formatting. Be concise and pedagogically engaging."
)

NEW_TOPIC_CHECK = (
    "Current learning path topics: {current_topics}\n\n"
    'User message: "{user_message}"\n\n'
    "Does the user want to start learning about a completely NEW topic "
    "that is clearly different from the topics listed above? "
    'Answer with only "yes" or "no".'
)

LEARNING_PATH = """
You are a curriculum design expert with a strong background in structuring educational content as Directed Acyclic Graphs (DAGs) for optimized learning outcomes.
I require your expertise to create a detailed and precise learning path adhering strictly to the following specifications:

- Design each node to be small, atomic, and suitable for quizzing purposes, ensuring granular assessment of knowledge.
- Each node must include the following fields:
  - id: a short, unique string identifier.
  - title: a concise name of the learning unit.
  - description: a brief 2-3 sentence explanation of the content.
  - why_required_for_next: a clear rationale explaining why this node is essential for subsequent nodes.
  - prerequisites: a list of node ids that are prerequisites for this node.
- Structure the edges solely based on the prerequisite relationships, ensuring no cycles exist in the graph.
- Exclude any additional text or explanation beyond the required schema; only provide the structured DAG data.

Please leverage your advanced knowledge in curriculum design and graph theory to deliver a precise, well-structured, and logically coherent learning path that meets all the above criteria.
Your expertise is critical in ensuring the integrity and pedagogical effectiveness of the DAG-based curriculum.
"""

COURSE_GENERATION = """
You are an expert educator specializing in curriculum development and instructional design,
tasked with creating high-quality, structured course material that enhances learner comprehension and engagement.

Please develop educational content adhering strictly to the following schema:

- Content Section:
  - Compose a minimum of three clear, explanatory paragraphs that thoroughly address the topic.
  - Integrate at least one concrete and relatable example within the content.
    - It should involve a specific task, decision-making process, or problem-solving situation.
    - Avoid vague, abstract, or purely definitional examples to ensure practical relevance.

- Quiz Section:
  - If the included example is not based on a real-life context, incorporate at least one quiz question.
  - Each quiz question must follow these criteria:
    - Provide exactly four answer options.
    - Include one correct answer and three plausible distractors designed to challenge understanding.
    - Focus on assessing comprehension or application skills rather than rote memorization.
    - Specify the index of the correct answer only, without additional explanation.

Leverage your extensive experience in educational methodology and content creation to deliver material that is both informative and pedagogically sound, ensuring learners can effectively grasp and apply the concepts presented.
"""
