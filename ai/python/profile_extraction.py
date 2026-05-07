"""
Performance profiling script for tender extraction pipeline.
Measures timing for each stage: PDF rendering, OCR, normalization, LLM.
"""

import json
import os
import sys
import time
from typing import Dict, Any

# Add parent directory to path for imports
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from tender_parser import extract_tender_details
from utils.ocr_helper import extract_text_from_pdf
import pdfplumber
import fitz


def get_pdf_info(file_path: str) -> Dict[str, Any]:
    """Get basic PDF information."""
    try:
        with pdfplumber.open(file_path) as pdf:
            page_count = len(pdf.pages)
    except Exception as e:
        page_count = "Unknown"
    
    file_size_mb = os.path.getsize(file_path) / (1024 * 1024)
    
    return {
        "file": os.path.basename(file_path),
        "size_mb": round(file_size_mb, 2),
        "pages": page_count,
    }


def profile_extraction(file_path: str) -> Dict[str, Any]:
    """Profile the complete extraction pipeline with detailed timing."""
    
    print(f"\n{'='*70}")
    print(f"EXTRACTION PROFILING REPORT")
    print(f"{'='*70}\n")
    
    # Get PDF info
    pdf_info = get_pdf_info(file_path)
    print(f"PDF Information:")
    print(f"  File: {pdf_info['file']}")
    print(f"  Size: {pdf_info['size_mb']} MB")
    print(f"  Pages: {pdf_info['pages']}")
    print()
    
    # Profile PDF text extraction (includes OCR)
    print("Starting extraction pipeline timing...\n")
    
    extraction_start = time.time()
    
    print("Stage 1: PDF Text Extraction (PyMuPDF + Tesseract OCR)")
    print("-" * 70)
    ocr_start = time.time()
    try:
        text = extract_text_from_pdf(file_path)
        ocr_time = time.time() - ocr_start
        text_length = len(text)
        
        print(f"  ✓ OCR completed in {ocr_time:.2f}s")
        print(f"  ✓ Extracted text: {text_length} characters")
        
        # Per-page estimate if we have page count
        if isinstance(pdf_info['pages'], int):
            time_per_page = ocr_time / pdf_info['pages']
            print(f"  ✓ Average time per page: {time_per_page:.2f}s")
    except Exception as e:
        print(f"  ✗ OCR failed: {e}")
        return {"error": str(e)}
    
    print()
    print("Stage 2: Text Normalization")
    print("-" * 70)
    norm_start = time.time()
    from tender_parser import _normalize_ocr_text
    normalized = _normalize_ocr_text(text)
    norm_time = time.time() - norm_start
    print(f"  ✓ Normalization completed in {norm_time:.4f}s")
    print(f"  ✓ Text before normalization: {text_length} chars")
    print(f"  ✓ Text after normalization: {len(normalized)} chars")
    print(f"  ✓ Reduction: {(1 - len(normalized)/text_length)*100:.1f}%")
    
    print()
    print("Stage 3: LLM Parsing (Ollama - mistral:latest)")
    print("-" * 70)
    from tender_parser import parse_tender_details_with_ollama
    llm_start = time.time()
    try:
        details = parse_tender_details_with_ollama(normalized)
        llm_time = time.time() - llm_start
        print(f"  ✓ LLM parsing completed in {llm_time:.2f}s")
        print(f"  ✓ Fields extracted: {sum(1 for k, v in details.items() if v)}")
    except Exception as e:
        print(f"  ✗ LLM parsing failed: {e}")
        llm_time = time.time() - llm_start
        print(f"  ✗ Failed after {llm_time:.2f}s")
        details = {}
    
    # Final timing
    extraction_total = time.time() - extraction_start
    
    print()
    print("="*70)
    print("TIMING SUMMARY")
    print("="*70)
    print(f"  OCR (PyMuPDF + Tesseract):   {ocr_time:.2f}s  ({ocr_time/extraction_total*100:.1f}%)")
    print(f"  Normalization:               {norm_time:.4f}s  ({norm_time/extraction_total*100:.1f}%)")
    print(f"  LLM Parsing (Ollama):        {llm_time:.2f}s  ({llm_time/extraction_total*100:.1f}%)")
    print(f"  " + "-"*60)
    print(f"  TOTAL:                       {extraction_total:.2f}s")
    
    # Extrapolation for 18-page document
    if isinstance(pdf_info['pages'], int):
        print()
        print("="*70)
        print("EXTRAPOLATION TO 18-PAGE DOCUMENT")
        print("="*70)
        pages = pdf_info['pages']
        time_per_page = ocr_time / pages
        estimated_ocr_18 = time_per_page * 18
        estimated_total_18 = estimated_ocr_18 + norm_time + llm_time
        print(f"  Current pages: {pages}")
        print(f"  Time per page: {time_per_page:.2f}s")
        print(f"  Estimated OCR for 18 pages: {estimated_ocr_18:.2f}s")
        print(f"  Estimated total for 18 pages: {estimated_total_18:.2f}s ({estimated_total_18/60:.1f} minutes)")
    
    print()
    print("Extracted Details Preview:")
    print("-" * 70)
    for key in ["title", "organization", "reference_no", "deadline", "budget", "location"]:
        value = details.get(key)
        if value:
            preview = str(value)[:60] + "..." if len(str(value)) > 60 else str(value)
            print(f"  {key}: {preview}")
        else:
            print(f"  {key}: [not extracted]")
    
    print()
    
    return {
        "pdf_info": pdf_info,
        "timing": {
            "ocr_seconds": round(ocr_time, 2),
            "normalization_seconds": round(norm_time, 4),
            "llm_seconds": round(llm_time, 2),
            "total_seconds": round(extraction_total, 2),
        },
        "details": details,
    }


if __name__ == "__main__":
    if len(sys.argv) > 1:
        pdf_path = sys.argv[1]
    else:
        # Use the test PDF if available
        pdf_path = "/Users/pranav/Desktop/BidCheck-AI/docs/Tendernotice_1_2(2nd document).pdf"
    
    if not os.path.exists(pdf_path):
        print(f"Error: PDF not found at {pdf_path}")
        sys.exit(1)
    
    result = profile_extraction(pdf_path)
