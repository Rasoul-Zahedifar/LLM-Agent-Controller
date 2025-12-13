# backend/backend/tools/_CommunicatorTool.py

from langchain.agents import Tool, load_tools
import subprocess
from transformers import MarianMTModel, MarianTokenizer
from common.config.config import device
import torch
import common.config.variables as var
from common.config.constants import HUMAN_TOOL_NAME, HUMAN_TOOL_DESCRIPTION, TEXT_TO_PDF_TOOL_NAME, TEXT_TO_PDF_TOOL_DESCRIPTION, TRANSLATE_TOOL_NAME, TRANSLATE_TOOL_DESCRIPTION

#Communicator Tool
human_tool = Tool(
    name=HUMAN_TOOL_NAME,
    description=HUMAN_TOOL_DESCRIPTION,
    func=load_tools(["human"])[0].run)

def text_to_pdf(text, filename="result.pdf"):
        
    file_name = f"output_dir/result_{var.iter+1}.pdf"
    subprocess.run(["pandoc", "output_dir/result.md", "-o", file_name, "--pdf-engine=xelatex"])

    return {"The PDF has been created successfully."}

text_to_pdf_tool = Tool(
    name=TEXT_TO_PDF_TOOL_NAME,
    description=TEXT_TO_PDF_TOOL_DESCRIPTION,
    func=text_to_pdf)


def translate_text(text, src_lang='en', tgt_lang='fr'):
    """
    Translates text from the source language to the target language using MarianMT.

    Args:
        text (str): The text to translate.
        src_lang (str): The source language code (e.g., 'en' for English).
        tgt_lang (str): The target language code (e.g., 'fr' for French).

    Returns:
        dict: The translated text.
    """

    controller_verbose_md = var.controller_verbose.replace("\n", "  \n")
    text = "Result Log\n\nStreaming Log with Images\n\n" + controller_verbose_md
    model_name = f'Helsinki-NLP/opus-mt-{src_lang}-{tgt_lang}'
    tokenizer = MarianTokenizer.from_pretrained(model_name)
    # Load the MarianMT model and tokenizer
    model = MarianMTModel.from_pretrained(model_name)
    model.to(device)
    tokenizer = MarianTokenizer.from_pretrained(model_name)

    # Tokenize and translate
    inputs = tokenizer(text, return_tensors='pt', padding=True)
    translated = model.generate(**inputs)

    # Decode the translated text
    translated_text = tokenizer.decode(translated[0], skip_special_tokens=True)

    with open("output_dir/result_translated.md", "w") as md_translated:
        md_translated.write(translated_text.replace("\n", "  \n"))

    file_name = f"output_dir/result_translated_{var.iteration+1}.pdf"
    subprocess.run(["pandoc", "output_dir/result_translated.md", "-o", file_name, "--pdf-engine=xelatex"])

    return {"The text has been translated successfully."}

translate_tool = Tool(
    name=TRANSLATE_TOOL_NAME,
    description=TRANSLATE_TOOL_DESCRIPTION,
    func=lambda input_str: translate_text(*[s.strip().strip('"') for s in input_str.split('", "')])
)

communicator_tools = [human_tool, text_to_pdf_tool, translate_tool]