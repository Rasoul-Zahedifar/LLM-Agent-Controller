from langchain.agents import Tool, load_tools
import subprocess
from transformers import MarianMTModel, MarianTokenizer
from config.config import device
import torch
import config.variables as var
# import TTS

#Communicator Tool
human_tool = Tool(
    name="human_tool",
    description="Use this tool to communicate with a human operator for guidance or additional input.",
    func=load_tools(["human"])[0].run)

def text_to_pdf(text, filename="result.pdf"):
    # pdf_path = f"./{filename}"
    # c = canvas.Canvas(pdf_path, pagesize=A4)
    # width, height = A4
    # margin = 50
    # max_width = width - 2 * margin
    # y_position = height - margin
    # font_name = "Helvetica"
    # font_size = 12
    # c.setFont(font_name, font_size)

    # for line in text.split("\n"):
    #     words = line.split()
    #     current_line = ""
    #     for word in words:
    #         test_line = f"{current_line} {word}".strip()
    #         text_width = stringWidth(test_line, font_name, font_size)
    #         if text_width <= max_width:
    #             current_line = test_line
    #         else:
    #             if y_position < margin:
    #                 c.showPage()
    #                 c.setFont(font_name, font_size)
    #                 y_position = height - margin
    #             c.drawString(margin, y_position, current_line)
    #             y_position -= 15
    #             current_line = word
    #     if current_line:
    #         if y_position < margin:
    #             c.showPage()
    #             c.setFont(font_name, font_size)
    #             y_position = height - margin
    #         c.drawString(margin, y_position, current_line)
    #         y_position -= 15

    # c.save()
    # return filename
    
    file_name = f"Output_dir/result_{var.iter+1}.pdf"
    subprocess.run(["pandoc", "Output_dir/result.md", "-o", file_name, "--pdf-engine=xelatex"])

    return {"The PDF has been created successfully."}

text_to_pdf_tool = Tool(
    name="text_to_pdf_tool",
    description="Converts provided text into a PDF file write all the messages into pdf.",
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

    def _run(self, text, filename="Output_dir/result"):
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
    name="text_to_speech_tool",
    description="Converts text into speech and returns the audio file path.",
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

    with open("Output_dir/result_translated.md", "w") as md_translated:
        md_translated.write(translated_text.replace("\n", "  \n"))

    file_name = f"Output_dir/result_translated_{var.iteration+1}.pdf"
    subprocess.run(["pandoc", "Output_dir/result_translated.md", "-o", file_name, "--pdf-engine=xelatex"])

    return {"The text has been translated successfully."}

translate_tool = Tool(
    name="translate_tool",
    description="Translates text from one language to another. It needs the abreviation form of the language name. only give the values, without keys, in the order of text, src_lang, tgt_lang.",
    func=lambda input_str: translate_text(*[s.strip().strip('"') for s in input_str.split('", "')])
)

communicator_tools = [human_tool, text_to_pdf_tool, text_to_speech_tool, translate_tool]