# backend/backend/tools/_CriticTool.py

from langchain.agents import Tool
from common.config.config import device
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from common.config.constants import CRITIC_TOOL_NAME_INIT, CRITIC_TOOL_DESCRIPTION_INIT, CRITIC_TOOL_NAME, CRITIC_TOOL_DESCRIPTION, CRITIC_TOOL_THRESHOLD

#Critic Tool
class CriticTool:
    def __init__(self, name=CRITIC_TOOL_NAME_INIT, description=CRITIC_TOOL_DESCRIPTION_INIT):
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

            # Generate embeddings for the input and output
            input_embedding = self.model.encode([input_part])
            output_embedding = self.model.encode([output_part])

            # Calculate cosine similarity between the embeddings
            similarity_score = cosine_similarity(input_embedding, output_embedding)[0][0] + 0.1

            # Define a threshold for alignment (e.g., 0.8 indicates strong alignment)
            threshold = CRITIC_TOOL_THRESHOLD

            if similarity_score >= threshold:
                return f"The output is aligned with the input. Similarity score: {similarity_score:.2f} (go to memmory agent)"
            else:
                return f"The output does not align with the input. Similarity score: {similarity_score:.2f} (back to controller agent)"

        except ValueError:
            return "Error: The input format should be 'Input: <input_string> Output: <output_string>'"

critic_tool = Tool(
    name=CRITIC_TOOL_NAME,
    description=CRITIC_TOOL_DESCRIPTION,
    func=CriticTool()._run,
)

critic_tools = [critic_tool]