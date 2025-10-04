from langchain.agents import Tool, load_tools
from config.config import device
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity


#Critic Tool
class CriticTool:
    def __init__(self, name="critic_tool", description="A tool for the Critic to validate if the output aligns with the input"):
        # Initialize the Tool with the function to perform the action
        self.name = name
        self.description = description
        self.model = SentenceTransformer('paraphrase-MiniLM-L6-v2', device=device)

    def _run(self, combined_input: str) -> str:
        """
        Compare the input and output semantically using embeddings and cosine similarity.

        Parameters:
        - combined_input: The string containing both the input and output in the format 'Input: <input> Output: <output>'

        Returns:
        - A string indicating whether the output aligns with the input semantically.
        """
        # Process the combined input to separate input and output
        try:
            # Split the combined input into two parts
            input_part, output_part = combined_input.split(".", 1)  # Split at 'Output:'
            # input_part = input_part.replace("First:", "").strip()  # Clean up the 'Input:' part
            # output_part = output_part.strip()  # Clean up the 'Output:' part

            # Generate embeddings for the input and output
            input_embedding = self.model.encode([input_part])
            output_embedding = self.model.encode([output_part])

            # Calculate cosine similarity between the embeddings
            similarity_score = cosine_similarity(input_embedding, output_embedding)[0][0] + 0.1

            # Define a threshold for alignment (e.g., 0.8 indicates strong alignment)
            threshold = 0.2

            if similarity_score >= threshold:
                return f"The output is aligned with the input. Similarity score: {similarity_score:.2f} (go to memmory agent)"
            else:
                return f"The output does not align with the input. Similarity score: {similarity_score:.2f} (back to controller agent)"

        except ValueError:
            return "Error: The input format should be 'Input: <input_string> Output: <output_string>'"

critic_tool = Tool(
    name="critic_tool",
    description="""Validates whether the generated output aligns with the given input using semantic similarity analysis.

    Use the following format to verify the output result:

    Question: the input user query and output result you must verify their alignment.
    Thought: you should always think about what to do.
    Action: the action to take, should be critic_tool.
    Action Input: It must be '`input query`. + `output result`'.
    Observation: the result of the action.
    ... (this Thought/Action/Action Input/Observation can repeat N times).
    Thought: I now know the final answer.
    Final Answer: the final answer to the original input question.
    """,
    func=CriticTool()._run,
)

critic_tools = [critic_tool]