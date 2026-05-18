#!/usr/bin/env python3
"""Extract quality descriptions from SR5 core rulebook HTML page."""
import re
import json

def extract_text(filepath):
    with open(filepath, "rb") as f:
        raw = f.read()
    for enc in ["gb18030", "gbk", "utf-8"]:
        try:
            text = raw.decode(enc)
            if len(text) > 100:
                return text
        except:
            continue
    return ""

# Read page 46 - core qualities
text = extract_text("/tmp/sr5pages/page_46.html")
text = re.sub(r"<[^>]+>", " ", text)
text = re.sub(r"&nbsp;", " ", text)
text = re.sub(r"\s+", " ", text).strip()

# Print the full extracted text for analysis
print(text)
