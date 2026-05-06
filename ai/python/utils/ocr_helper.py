"""
OCR helper for tender PDF extraction.

Tries embedded PDF text first, then uses OpenCV preprocessing plus Tesseract
OCR for scanned pages.
"""

from __future__ import annotations

from typing import List

import cv2
import numpy as np
import fitz
import pdfplumber

try:
	import pytesseract
	from PIL import Image
except ImportError as exc:  # pragma: no cover - environment dependent
	raise ImportError(
		"OCR dependencies are missing. Install pdfplumber, pytesseract, pillow, pymupdf, and opencv-python-headless."
	) from exc


def _preprocess_image(image: Image.Image) -> np.ndarray:
	array = np.array(image)
	gray = cv2.cvtColor(array, cv2.COLOR_RGB2GRAY)
	gray = cv2.GaussianBlur(gray, (3, 3), 0)
	thresholded = cv2.adaptiveThreshold(
		gray,
		255,
		cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
		cv2.THRESH_BINARY,
		31,
		11,
	)
	return cv2.medianBlur(thresholded, 3)


def _ocr_page(image: Image.Image) -> str:
	processed = _preprocess_image(image)
	config = "--oem 1 --psm 6"
	return pytesseract.image_to_string(processed, config=config)


def extract_text_from_pdf(file_path: str) -> str:
	"""Extract text from a PDF using embedded text first and OCR fallback."""

	full_text: List[str] = []

	try:
		with pdfplumber.open(file_path) as pdf:
			document = fitz.open(file_path)
			page_count = min(len(pdf.pages), len(document))

			for page_num, page in enumerate(pdf.pages, start=1):
				text = page.extract_text() or ""

				if len(text.strip()) > 40:
					full_text.append(f"[PAGE {page_num}]\n{text.strip()}")
					continue

				if page_num <= page_count:
					page_index = page_num - 1
					page_image = document.load_page(page_index).get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
					image = Image.frombytes("RGB", [page_image.width, page_image.height], page_image.samples)
					ocr_text = _ocr_page(image)
					if len(ocr_text.strip()) > 20:
						full_text.append(f"[PAGE {page_num}]\n{ocr_text.strip()}")

			document.close()

	except Exception as error:
		raise ValueError(f"Failed to extract text from PDF: {error}") from error

	return "\n\n".join(full_text)
