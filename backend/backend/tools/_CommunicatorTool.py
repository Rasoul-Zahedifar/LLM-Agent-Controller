# backend/backend/tools/_CommunicatorTool.py

from langchain.agents import Tool, load_tools
import subprocess
from transformers import MarianMTModel, MarianTokenizer
from common.config.config import device
import torch
import common.config.variables as var
from common.config.constants import HUMAN_TOOL_NAME, HUMAN_TOOL_DESCRIPTION, TEXT_TO_PDF_TOOL_NAME, TEXT_TO_PDF_TOOL_DESCRIPTION, TEXT_TO_SPEECH_TOOL_NAME, TEXT_TO_SPEECH_TOOL_DESCRIPTION, TRANSLATE_TOOL_NAME, TRANSLATE_TOOL_DESCRIPTION
# import TTS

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

class TextToSpeech:
    def __init__(self, model_name="tts_models/en/ljspeech/tacotron2-DDC", device=None):
        """
        Initializes the TextToSpeech model.

        Args:
            model_name (str): The name of the TTS model to be used.
            device (torch.device or str): The device to run the model on, either 'cuda' or 'cpu'.
        """
        self.device = device or torch.device("cuda" if torch.cuda.is_available() else "cpu")
        # self.tts_model = TTS(model_name)
        # self.tts_model.to(self.device)

    def _run(self, text, filename="output_dir/result"):
        """
        Converts text to speech and saves it as an audio file.

        Args:
            text (str): The text to be converted into speech.
            filename (str): The name of the output audio file.

        Returns:
            dict: The path to the generated audio file.
        """

        text = var.Controller_message
        audio_path = f"./{filename}_{var.iteration+1}.wav"
        # self.tts_model.tts_to_file(text=text, file_path=audio_path)
        return {"audio_path": audio_path}

text_to_speech_tool = Tool(
    name=TEXT_TO_SPEECH_TOOL_NAME,
    description=TEXT_TO_SPEECH_TOOL_DESCRIPTION,
    func=TextToSpeech()._run)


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

communicator_tools = [human_tool, text_to_pdf_tool, text_to_speech_tool, translate_tool]