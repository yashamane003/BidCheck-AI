"""
Production-ready tender document extraction and parsing service.
Extracts key details from tender PDFs using embedded text plus OCR fallback.
"""

import json
import os
import re
import sys
import urllib.error
import urllib.request
from typing import Any, Dict

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from utils.ocr_helper import extract_text_from_pdf


OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral:latest")


def _fallback_heuristic_parser(text: str) -> Dict[str, Any]:
    lines = text.split("\n")
    details = {
        "title": None,
        "summary": None,
        "description": None,
        "organization": None,
        "reference_no": None,
        "tender_id": None,
        "criteria": [],
        "deadline": None,
        "required_documents": [],
        "evaluation_criteria": [],
        "eligibility_requirements": [],
        "budget": None,
        "emd": None,
        "contact_info": None,
        "location": None,
    }

    for i, line in enumerate(lines):
        clean_line = line.strip()
        line_lower = clean_line.lower()

        if not clean_line:
            continue

        if details["title"] is None and 10 < len(clean_line) < 160:
            if any(keyword in line_lower for keyword in ["tender", "rft", "rfp", "bid", "invitation"]):
                details["title"] = clean_line

        if not details["organization"] and any(keyword in line_lower for keyword in ["division", "project", "department", "office", "authority"]):
            details["organization"] = clean_line

        if not details["reference_no"] and any(keyword in line_lower for keyword in ["tender no", "ref no", "reference", "nit no", "nh-lps", "bid no"]):
            details["reference_no"] = clean_line

        if not details["tender_id"] and any(keyword in line_lower for keyword in ["tender id", "nit no", "bid no", "reference"]):
            details["tender_id"] = clean_line

        if not details["description"] and len(clean_line) > 20:
            if any(keyword in line_lower for keyword in ["description", "overview", "about", "scope"]):
                desc_lines = []
                for j in range(i + 1, min(i + 6, len(lines))):
                    next_line = lines[j].strip()
                    if next_line:
                        desc_lines.append(next_line)
                if desc_lines:
                    details["description"] = " ".join(desc_lines)[:400]

        if not details["deadline"] and any(keyword in line_lower for keyword in ["deadline", "closing date", "submission date", "last date"]):
            details["deadline"] = clean_line

        if not details["budget"] and any(keyword in line_lower for keyword in ["budget", "estimated cost", "contract value", "emd", "earnest money"]):
            details["budget"] = clean_line

        if not details["emd"] and any(keyword in line_lower for keyword in ["emd", "earnest money", "bid security"]):
            details["emd"] = clean_line

        if not details["location"] and any(keyword in line_lower for keyword in ["location", "project", "site", "district", "manipur", "state"]):
            details["location"] = clean_line

        if any(keyword in line_lower for keyword in ["eligibility", "qualification", "requirement", "experience"]):
            details["eligibility_requirements"].append(clean_line)

        if any(keyword in line_lower for keyword in ["evaluation", "scoring", "criteria", "marks"]):
            details["evaluation_criteria"].append(clean_line)

        if any(keyword in line_lower for keyword in ["document", "attachment", "submit", "enclose"]):
            details["required_documents"].append(clean_line)

    details["criteria"] = [c for c in details.get("criteria", []) if c]
    details["required_documents"] = list(dict.fromkeys([d for d in details.get("required_documents", []) if d]))[:5]
    details["evaluation_criteria"] = list(dict.fromkeys([e for e in details.get("evaluation_criteria", []) if e]))[:5]
    details["eligibility_requirements"] = list(dict.fromkeys([e for e in details.get("eligibility_requirements", []) if e]))[:5]

    if not details["summary"]:
        details["summary"] = details["description"]

    return details


def _extract_json_block(raw_text: str) -> str:
    match = re.search(r"```json\s*(\{.*?\})\s*```", raw_text, re.DOTALL)
    if match:
        return match.group(1)

    match = re.search(r"\{.*\}", raw_text, re.DOTALL)
    if match:
        return match.group(0)

    return raw_text.strip()


def _normalize_ocr_text(text: str) -> str:
    lines = []

    for line in text.splitlines():
        cleaned = line.strip()
        if not cleaned:
            continue

        if re.fullmatch(r"\[PAGE\s+\d+\]", cleaned):
            continue

        if cleaned in {"-", ",", ".", ":", ";"}:
            continue

        lines.append(cleaned)

    normalized = "\n".join(lines)
    normalized = re.sub(r"[ \t]+", " ", normalized)
    return normalized.strip()


def _looks_like_raw_ocr(text: str | None) -> bool:
    if not text:
        return False

    return "[PAGE" in text or len([line for line in text.splitlines() if line.strip()]) > 8


def _extract_key_facts_from_text(text: str) -> Dict[str, Any]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    joined = " ".join(lines)

    facts = {
        "organization": None,
        "reference_no": None,
        "tender_id": None,
        "location": None,
        "deadline": None,
        "budget": None,
        "emd": None,
        "summary": None,
    }

    ref_match = re.search(r"(NH-[A-Z0-9/-]+)", joined, re.IGNORECASE)
    if ref_match:
        facts["reference_no"] = ref_match.group(1)
        facts["tender_id"] = ref_match.group(1)

    money_match = re.search(r"\b\d{1,3}(?:,\d{2,3})*(?:/\-)?\b", joined)
    if money_match:
        facts["budget"] = money_match.group(0)

    date_match = re.search(r"\b\d{2}\.\d{2}\.\d{4}\b", joined)
    if date_match:
        facts["deadline"] = date_match.group(0)

    emd_match = re.search(r"EMD[^\d]{0,20}(\d[\d,]*\/?-?)", joined, re.IGNORECASE)
    if emd_match:
        facts["emd"] = emd_match.group(1)

    location_candidates = [
        line for line in lines if any(token in line.lower() for token in ["district", "manipur", "project", "division", "office", "address"])
    ]
    if location_candidates:
        facts["location"] = location_candidates[0][:180]

    organization_candidates = [
        line for line in lines if any(token in line.lower() for token in ["division", "project", "department", "authority"])
    ]
    if organization_candidates:
        facts["organization"] = organization_candidates[0][:180]

    summary_bits = []
    if facts["organization"]:
        summary_bits.append(facts["organization"])
    if facts["reference_no"]:
        summary_bits.append(f"Ref: {facts['reference_no']}")
    if facts["deadline"]:
        summary_bits.append(f"Date: {facts['deadline']}")
    if facts["budget"]:
        summary_bits.append(f"Budget: {facts['budget']}")
    if facts["location"]:
        summary_bits.append(facts["location"])

    if summary_bits:
        facts["summary"] = " | ".join(summary_bits)

    return facts


def parse_tender_details_with_ollama(text: str) -> Dict[str, Any]:
    """Use local Ollama to structure tender details from OCR text."""

    normalized_text = _normalize_ocr_text(text)

    prompt = f"""
You are extracting structured data from a tender PDF.
The text below is OCR output from scanned or rendered PDF pages. Its purpose is to recover the tender's real content.
Treat it as a noisy transcription, not as literal final text.

Important OCR rules:
- Ignore page markers like [PAGE 1], repeated headers, footers, and scanning artifacts.
- Reconstruct the logical tender fields from the noisy OCR text.
- Prefer the actual tender title, deadline, budget, eligibility, documents, and evaluation criteria.
- Produce a concise 2-3 sentence summary of the tender instead of copying OCR lines.
- Do not copy page text verbatim into the summary or description.

Return ONLY valid JSON with this schema:
{{
  "title": string or null,
    "summary": string or null,
    "description": string or null,
    "organization": string or null,
    "reference_no": string or null,
    "tender_id": string or null,
  "criteria": array,
  "deadline": string or null,
  "required_documents": array,
  "evaluation_criteria": array,
  "eligibility_requirements": array,
  "budget": string or null,
    "emd": string or null,
    "location": string or null,
  "contact_info": string or null
}}

Rules:
- Do not add markdown, explanation, or extra keys.
- If a field is not present, use null or an empty array.
- Keep extracted text concise, cleaned, and faithful to the document.
- For `summary`, explain the purpose of the tender, what is being invited, and the main submission timeline.

TENDER TEXT:
{normalized_text[:20000]}
""".strip()

    payload = json.dumps({
        "model": OLLAMA_MODEL,
        "messages": [
            {"role": "system", "content": "You extract tender details and respond with strict JSON only."},
            {"role": "user", "content": prompt},
        ],
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0.1,
        },
    }).encode("utf-8")

    request = urllib.request.Request(
        f"{OLLAMA_BASE_URL.rstrip('/')}/api/chat",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            raw_response = response.read().decode("utf-8")
            response_data = json.loads(raw_response)
            content = response_data["message"]["content"]
            parsed = json.loads(_extract_json_block(content))

            parsed.setdefault("criteria", [])
            parsed.setdefault("required_documents", [])
            parsed.setdefault("evaluation_criteria", [])
            parsed.setdefault("eligibility_requirements", [])
            parsed.setdefault("summary", None)
            parsed.setdefault("organization", None)
            parsed.setdefault("reference_no", None)
            parsed.setdefault("tender_id", None)
            parsed.setdefault("emd", None)
            parsed.setdefault("location", None)

            key_facts = _extract_key_facts_from_text(normalized_text)
            for field in ["organization", "reference_no", "tender_id", "location", "deadline", "budget", "emd"]:
                if not parsed.get(field) and key_facts.get(field):
                    parsed[field] = key_facts[field]

            if _looks_like_raw_ocr(parsed.get("summary")) or not parsed.get("summary"):
                parsed["summary"] = key_facts.get("summary") or parsed.get("description")

            if _looks_like_raw_ocr(parsed.get("description")):
                parsed["description"] = parsed.get("summary")

            return parsed
    except (urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError, ValueError):
        fallback = _fallback_heuristic_parser(normalized_text)
        key_facts = _extract_key_facts_from_text(normalized_text)
        for field in ["organization", "reference_no", "tender_id", "location", "deadline", "budget", "emd"]:
            if not fallback.get(field) and key_facts.get(field):
                fallback[field] = key_facts[field]
        if _looks_like_raw_ocr(fallback.get("summary")) or not fallback.get("summary"):
            fallback["summary"] = key_facts.get("summary") or fallback.get("description")
        if _looks_like_raw_ocr(fallback.get("description")):
            fallback["description"] = fallback.get("summary")
        return fallback


def parse_tender_details(text: str) -> Dict[str, Any]:
    return parse_tender_details_with_ollama(text)


def extract_tender_details(file_path: str) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Tender file not found: {file_path}")

    text = extract_text_from_pdf(file_path)

    if not text or len(text.strip()) < 50:
        raise ValueError("Unable to extract meaningful text from the tender document")

    details = parse_tender_details(text)
    details["full_text_preview"] = text[:1000]
    details.setdefault("criteria", [])
    details.setdefault("required_documents", [])
    details.setdefault("evaluation_criteria", [])
    details.setdefault("eligibility_requirements", [])
    details.setdefault("summary", details.get("description"))
    details.setdefault("organization", None)
    details.setdefault("reference_no", None)
    details.setdefault("tender_id", None)
    details.setdefault("emd", None)
    details.setdefault("location", None)

    if not details.get("title"):
        first_lines = [line.strip() for line in text.splitlines() if line.strip()][:5]
        if first_lines:
            details["title"] = first_lines[0][:160]

    if not details.get("description"):
        details["description"] = details.get("summary") or text[:400] if text else None

    if not details.get("summary"):
        details["summary"] = details.get("description")

    return details


if __name__ == "__main__":
    if len(sys.argv) > 1:
        file_path = sys.argv[1]
        try:
            result = extract_tender_details(file_path)
            print(json.dumps(result, indent=2))
        except Exception as e:
            print(json.dumps({"error": str(e)}, indent=2))
