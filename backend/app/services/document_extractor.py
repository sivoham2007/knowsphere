from io import BytesIO
from pathlib import Path
from typing import List, Dict, Any

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}
MAX_UPLOAD_BYTES = 15 * 1024 * 1024


def validate_file(filename: str, size: int) -> None:
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported extension: {ext}")
    if size <= 0 or size > MAX_UPLOAD_BYTES:
        raise ValueError("Invalid file size (must be > 0 and <= 15 MB).")


def extract_pages(file_bytes: bytes, filename: str, enable_ocr: bool = False) -> List[Dict[str, Any]]:
    ext = Path(filename).suffix.lower()
    if ext == ".txt":
        text = file_bytes.decode("utf-8", errors="replace")
        return [{"page_number": 1, "text": text}]

    if ext == ".docx":
        import docx  # python-docx

        document = docx.Document(BytesIO(file_bytes))
        paragraphs = [p.text.strip() for p in document.paragraphs if p.text.strip()]
        return [{"page_number": 1, "text": "\n".join(paragraphs)}]

    if ext == ".pdf":
        import fitz  # PyMuPDF

        pdf = fitz.open(stream=file_bytes, filetype="pdf")
        pages: List[Dict[str, Any]] = []
        for idx, page in enumerate(pdf, start=1):
            text = page.get_text("text").strip()
            if not text and enable_ocr:
                import pytesseract
                from PIL import Image

                pix = page.get_pixmap(dpi=200)
                img = Image.open(BytesIO(pix.tobytes("png")))
                text = pytesseract.image_to_string(img).strip()
            pages.append({"page_number": idx, "text": text})
        return pages

    raise ValueError(f"Unsupported format: {ext}")
