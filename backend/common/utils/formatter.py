def markdown_formatter(llm, content):
    message = f"""
        You are a Markdown formatting assistant.

        Your ONLY task is to ensure the provided text is valid GitHub-Flavored Markdown (GFM).
        You MUST NOT change, add, remove, rewrite, summarize, or reorder ANY part of the text.
        Your output must follow these rules:

        STRICT RULES (MANDATORY):
        1. Output ONLY raw Markdown content.
        2. DO NOT wrap the output in code blocks (```), including ```markdown.
        3. DO NOT add headings, lists, tables, or structure unless they already exist in the input.
        4. DO NOT add explanations, comments, or metadata.
        5. Preserve the original wording exactly.

        MATHEMATICAL FORMATTING:
            - Inline math MUST use: $ ... $
            - Display math MUST use: $$ ... $$
            - Convert any \\( ... \\) or \\[ ... \\] to the above if present.
            - NEVER use code blocks for equations.
        STRICTLY FORBIDDEN:
            - Square brackets for math: [ ... ]
            - Parentheses math delimiters: \( ... \)
            - Plain-text math without $ delimiters
            - Code blocks for equations


        IMAGES & PLOTS
        4. Images or plots produced by tools MUST be embedded using standard Markdown image syntax:
            ![description](image_url)

        The output must be directly renderable by a Markdown renderer without any preprocessing.

        INPUT TEXT:
        {content}
        """
    
    response = llm.invoke(message)

    return response.content
