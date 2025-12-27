# backend/backend/parser/_SubtitleParser.py

import os
import re

def parse_vtt(slug, timestamp):
    """
    Parse a .vtt subtitle file and return all subtitle text
    up to and including the one active at the given timestamp.
    Output is plain text (no timestamps or line breaks).
    """
    relative_path = f"../../common/assets/subtitles/{slug}.vtt"

    current_dir = os.path.dirname(os.path.abspath(__file__))
    file_path = os.path.join(current_dir, relative_path)
    if not os.path.exists(file_path):
        raise "Subtitle File Not Found"

    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # Remove WEBVTT header
    content = re.sub(r'WEBVTT.*\n', '', content)

    # Split into subtitle blocks
    blocks = re.split(r'\n\n+', content.strip())

    result_texts = []

    for block in blocks:
        lines = block.strip().split('\n')
        if not lines:
            continue

        # Find timestamps
        time_match = re.search(r'(\d{2}:\d{2}:\d{2}\.\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}\.\d{3})', block)
        if not time_match:
            continue

        start = time_to_seconds(time_match.group(1))
        end = time_to_seconds(time_match.group(2))

        # Extract subtitle text
        text_lines = [line for line in lines if not re.match(r'\d{2}:\d{2}:\d{2}\.\d{3}', line)]
        text = ' '.join(text_lines).strip()

        # Add text if it’s before or includes the current timestamp
        if end <= timestamp or (start <= timestamp <= end):
            result_texts.append(text)
        elif start > timestamp:
            break  # stop early — we’ve passed the current timestamp

    return ' '.join(result_texts).strip()


def time_to_seconds(t):
    """Convert HH:MM:SS.mmm to total seconds."""
    h, m, s = t.split(':')
    return int(h)*3600 + int(m)*60 + float(s)
