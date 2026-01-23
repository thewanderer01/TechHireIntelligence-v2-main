import fitz  # PyMuPDF


def extract_text_from_pdf_bytes(data: bytes) -> str | None:
    """
    Extract readable text from a PDF given as bytes.
    Returns None if parsing fails or no text is found.
    """
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception:
        return None

    texts = []
    for page in doc:
        # Get plain text from each page
        page_text = page.get_text("text")
        if page_text:
            texts.append(page_text)

    doc.close()
    full_text = "\n".join(texts).strip()
    return full_text or None
