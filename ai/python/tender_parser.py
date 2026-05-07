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


def _load_env_file(file_path: str) -> None:
    if not os.path.exists(file_path):
        return

    with open(file_path, "r", encoding="utf-8") as env_file:
        for raw_line in env_file:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue

            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


for candidate_env in [
    os.path.abspath(os.path.join(CURRENT_DIR, "../../backend/.env")),
    os.path.abspath(os.path.join(CURRENT_DIR, "../../.env")),
    os.path.abspath(os.path.join(CURRENT_DIR, "../.env")),
    os.path.abspath(os.path.join(CURRENT_DIR, ".env")),
]:
    _load_env_file(candidate_env)


GROK_API_KEY = os.getenv("GROK_API_KEY") or os.getenv("XAI_API_KEY")
GROK_BASE_URL = os.getenv("GROK_BASE_URL", "https://api.x.ai/v1")
GROK_MODEL = os.getenv("GROK_MODEL", "grok-3-mini")
PROMPT_FILE_PATH = os.path.join(CURRENT_DIR, "prompt.txt")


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


def _compact_text(text: str | None) -> str | None:
    if not text:
        return None

    compacted = re.sub(r"\s+", " ", str(text)).strip()
    compacted = compacted.strip(" \t-:;,.|")
    return compacted or None


def _strip_clause_prefix(text: str | None) -> str | None:
    compacted = _compact_text(text)
    if not compacted:
        return None

    cleaned = re.sub(r"^\s*(?:\(?[ivxlcdm0-9]+\)?[.)]|\(?[ivxlcdm0-9]+\)?\s*[-:])\s*", "", compacted, flags=re.IGNORECASE)
    cleaned = re.sub(r"^\s*(?:clause|section|schedule)\s*[\w.-]+\s*[-:)]?\s*", "", cleaned, flags=re.IGNORECASE)
    return _compact_text(cleaned)


def _as_list(value: Any) -> list[str]:
    if not value:
        return []

    if isinstance(value, list):
        items = value
    else:
        items = [value]

    cleaned_items = []
    for item in items:
        cleaned_item = _strip_clause_prefix(item)
        if cleaned_item:
            cleaned_items.append(cleaned_item)

    return list(dict.fromkeys(cleaned_items))


def _structured_tender_template() -> Dict[str, Any]:
    return {
        "title": None,
        "organization": None,
        "reference_no": None,
        "tender_id": None,
        "nit_number": None,
        "issue_date": None,
        "description": None,
        "location": None,
        "deadline": {
            "publishing_date": None,
            "document_download_start": None,
            "pre_bid_meeting": None,
            "bid_submission_start": None,
            "bid_submission_closing": None,
            "offline_submission_closing": None,
            "technical_bid_opening": None,
            "price_bid_opening": None,
            "bid_validity_period": None,
            "completion_period": None,
        },
        "budget": {
            "estimated_cost": None,
            "bid_security_EMD": None,
            "cost_of_bid_document": None,
            "payment_modes": [],
            "payment_in_favour_of": None,
            "payment_bank": None,
        },
        "required_documents": [],
        "evaluation_criteria": [],
        "eligibility_requirements": [],
        "evaluation_criteria": [],
        "contact_info": {
            "authority_name_designation": None,
            "department": None,
            "address": None,
            "email": None,
            "contact_person_name": None,
            "contact_person_designation": None,
            "submission_addresses": [],
            "tender_portal_url": None,
            "organization_website": None,
            "registered_office": None,
            "CIN": None,
        },
    }


def _nested_text(source: Any, *keys: str) -> str | None:
    current = source
    for key in keys:
        if not isinstance(current, dict):
            return None
        current = current.get(key)
    return _compact_text(current)


def _first_text(*values: Any) -> str | None:
    for value in values:
        if isinstance(value, dict):
            continue
        cleaned = _compact_text(value)
        if cleaned:
            return cleaned
    return None


def _coalesce_nested_text(source: Any, *paths: tuple[str, ...]) -> str | None:
    for path in paths:
        value = _nested_text(source, *path)
        if value:
            return value
    return None


def _clean_text_list(values: Any) -> list[str]:
    return _as_list(values)


def _extract_date_value(text: str | None) -> str | None:
    compacted = _compact_text(text)
    if not compacted:
        return None

    match = re.search(r"\b\d{2}\.\d{2}\.\d{4}(?:,\s*\d{1,2}:\d{2}\s*Hrs?)?\b", compacted, re.IGNORECASE)
    if match:
        return match.group(0)

    return compacted


def _extract_nit_number(text: str) -> str | None:
    match = re.search(r"\b\d+\s*\(\s*[A-Z0-9]+\s*\)", text)
    if match:
        return _compact_text(match.group(0))
    match = re.search(r"NIT\s*No\.?\s*([A-Z0-9]+(?:\s*\([A-Z0-9]+\))?)", text, re.IGNORECASE)
    if match:
        return _compact_text(match.group(1))
    return None


def _extract_issue_date(text: str) -> str | None:
    match = re.search(r"\b(?:dt\.|dated|date of issue|issue date)\s*[:\-]?\s*(\d{2}\.\d{2}\.\d{4})", text, re.IGNORECASE)
    if match:
        return match.group(1)
    date_match = re.search(r"\b\d{2}\.\d{2}\.\d{4}\b", text)
    if date_match:
        return date_match.group(0)
    return None


def _load_prompt_template() -> str:
    if os.path.exists(PROMPT_FILE_PATH):
        with open(PROMPT_FILE_PATH, "r", encoding="utf-8") as prompt_file:
            return prompt_file.read().strip()

    raise FileNotFoundError(f"Prompt template not found: {PROMPT_FILE_PATH}")


def _extract_bidding_mode(text: str) -> str | None:
    patterns = [
        r"Single\s+Stage\s+Two\s+Part",
        r"Single\s+Stage\s+One\s+Part",
        r"Domestic\s+Competitive\s+Bidding",
        r"e-Procurement\s+System",
        r"e-Tendering",
        r"Open\s+Tender",
        r"Limited\s+Tender",
    ]

    found = []
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            value = _compact_text(match.group(0))
            if value and value not in found:
                found.append(value)

    if found:
        return ", ".join(found)
    return None


def _build_description(normalized_text: str, structured: Dict[str, Any], key_facts: Dict[str, Any]) -> str | None:
    parts = []
    organization = _compact_text(structured.get("organization") or key_facts.get("organization"))
    title = _compact_text(structured.get("title"))
    reference_no = _compact_text(structured.get("reference_no") or key_facts.get("reference_no"))
    nit_number = _compact_text(structured.get("nit_number"))
    issue_date = _compact_text(structured.get("issue_date"))
    location = _compact_text(structured.get("location") or structured.get("contact_info", {}).get("address"))
    bidding_mode = _extract_bidding_mode(normalized_text)

    if organization:
        parts.append(organization)
    if title and (not parts or title.lower() not in parts[0].lower()):
        parts.append(title)
    if reference_no:
        parts.append(f"Tender reference No. {reference_no}")
    if nit_number:
        parts.append(f"NIT No. {nit_number}")
    if issue_date:
        parts.append(f"Date of issue {issue_date}")
    if location:
        parts.append(f"Location: {location}")
    if bidding_mode:
        parts.append(f"Mode of bidding: {bidding_mode}")

    if not parts:
        return None

    return ". ".join(dict.fromkeys(parts))


def _merge_structured_tender(parsed: Dict[str, Any], normalized_text: str) -> Dict[str, Any]:
    key_facts = _extract_key_facts_from_text(normalized_text)
    structured = _structured_tender_template()
    parsed_deadline = parsed.get("deadline") if isinstance(parsed.get("deadline"), dict) else {}
    parsed_budget = parsed.get("budget") if isinstance(parsed.get("budget"), dict) else {}
    parsed_contact = parsed.get("contact_info") if isinstance(parsed.get("contact_info"), dict) else {}
    parsed_offline_contact = parsed_contact.get("offline_submission_contact") if isinstance(parsed_contact.get("offline_submission_contact"), dict) else {}

    title = _compact_text(parsed.get("title")) or _compact_text(key_facts.get("summary")) or _compact_text(key_facts.get("organization"))
    if not title:
        first_lines = [line.strip() for line in normalized_text.splitlines() if line.strip()][:5]
        if first_lines:
            title = first_lines[0][:160]
    structured["title"] = title

    structured["organization"] = _coalesce_nested_text(parsed_contact, ("authority_name_designation",), ("tender_inviting_authority",), ("department",)) or _compact_text(parsed.get("organization")) or _compact_text(key_facts.get("organization"))
    structured["reference_no"] = _compact_text(parsed.get("reference_no")) or _compact_text(key_facts.get("reference_no"))
    structured["tender_id"] = _compact_text(parsed.get("tender_id")) or _compact_text(key_facts.get("tender_id"))
    structured["nit_number"] = _compact_text(parsed.get("nit_number")) or _extract_nit_number(normalized_text)
    structured["issue_date"] = _compact_text(parsed.get("issue_date")) or _extract_issue_date(normalized_text) or _compact_text(key_facts.get("issue_date"))
    structured["location"] = _coalesce_nested_text(parsed_contact, ("address",), ("submission_addresses",)) or _compact_text(parsed.get("location")) or _compact_text(key_facts.get("location"))

    deadline = structured["deadline"]
    deadline["publishing_date"] = _nested_text(parsed_deadline, "publishing_date") or _compact_text(parsed.get("publishing_date")) or _compact_text(key_facts.get("publishing_date"))
    deadline["document_download_start"] = _nested_text(parsed_deadline, "document_download_start") or _compact_text(parsed.get("document_download_start")) or _compact_text(key_facts.get("document_download_start"))
    deadline["pre_bid_meeting"] = _nested_text(parsed_deadline, "pre_bid_meeting") or _compact_text(parsed.get("pre_bid_meeting")) or "N.A."
    deadline["bid_submission_start"] = _nested_text(parsed_deadline, "bid_submission_start") or _compact_text(parsed.get("bid_submission_start")) or _compact_text(key_facts.get("bid_submission_start"))
    deadline["bid_submission_closing"] = _nested_text(parsed_deadline, "bid_submission_closing") or _compact_text(parsed.get("deadline")) or _compact_text(key_facts.get("deadline"))
    deadline["offline_submission_closing"] = _nested_text(parsed_deadline, "offline_submission_closing") or _compact_text(parsed.get("offline_submission_closing"))
    deadline["technical_bid_opening"] = _nested_text(parsed_deadline, "technical_bid_opening") or _compact_text(parsed.get("technical_bid_opening"))
    deadline["price_bid_opening"] = _nested_text(parsed_deadline, "price_bid_opening") or _compact_text(parsed.get("price_bid_opening")) or "To be intimated later"
    deadline["bid_validity_period"] = _nested_text(parsed_deadline, "bid_validity_period") or _compact_text(parsed.get("bid_validity_period")) or _compact_text(key_facts.get("summary"))
    deadline["completion_period"] = _nested_text(parsed_deadline, "completion_period") or _compact_text(parsed.get("completion_period"))

    budget = structured["budget"]
    budget["estimated_cost"] = _nested_text(parsed_budget, "estimated_cost") or _compact_text(parsed.get("estimated_cost") or parsed.get("budget"))
    budget["bid_security_EMD"] = _nested_text(parsed_budget, "bid_security_EMD") or _compact_text(parsed.get("bid_security_EMD") or parsed.get("emd") or key_facts.get("emd"))
    budget["cost_of_bid_document"] = _nested_text(parsed_budget, "cost_of_bid_document") or _compact_text(parsed.get("cost_of_bid_document"))
    budget["payment_modes"] = _as_list(parsed_budget.get("payment_modes") if isinstance(parsed_budget, dict) else parsed.get("payment_modes"))
    budget["payment_in_favour_of"] = _nested_text(parsed_budget, "payment_in_favour_of") or _compact_text(parsed.get("payment_in_favour_of"))
    budget["payment_bank"] = _nested_text(parsed_budget, "payment_bank") or _compact_text(parsed.get("payment_bank")) or _compact_text(parsed.get("payment_bank_branch"))

    structured["required_documents"] = _as_list(parsed.get("required_documents"))
    structured["evaluation_criteria"] = _as_list(parsed.get("evaluation_criteria"))
    structured["eligibility_requirements"] = _as_list(parsed.get("eligibility_requirements"))

    contact_info = structured["contact_info"]
    contact_info["authority_name_designation"] = _nested_text(parsed_contact, "authority_name_designation") or _compact_text(parsed.get("authority_name_designation") or parsed.get("tender_inviting_authority") or structured["organization"])
    contact_info["department"] = _nested_text(parsed_contact, "department") or _compact_text(parsed.get("department")) or _compact_text(key_facts.get("organization"))
    contact_info["address"] = _nested_text(parsed_contact, "address") or _compact_text(parsed.get("address") or parsed.get("location") or key_facts.get("location")) or structured["location"]
    contact_info["email"] = _nested_text(parsed_contact, "email") or _compact_text(parsed.get("email"))
    contact_info["contact_person_name"] = _nested_text(parsed_contact, "contact_person_name") or _nested_text(parsed_offline_contact, "name") or _compact_text(parsed.get("contact_person_name"))
    contact_info["contact_person_designation"] = _nested_text(parsed_contact, "contact_person_designation") or _nested_text(parsed_offline_contact, "designation") or _compact_text(parsed.get("contact_person_designation"))
    submission_addresses = _as_list(parsed_contact.get("submission_addresses") if isinstance(parsed_contact, dict) else parsed.get("submission_addresses"))
    if not submission_addresses:
        address_1 = _nested_text(parsed_offline_contact, "address_1")
        address_2 = _nested_text(parsed_offline_contact, "address_2")
        submission_addresses = [value for value in [address_1, address_2, contact_info["address"]] if value]
    contact_info["submission_addresses"] = submission_addresses

    contact_info["tender_portal_url"] = _nested_text(parsed_contact, "tender_portal_url") or _compact_text(parsed.get("tender_portal_url") or parsed.get("tender_portal"))
    contact_info["organization_website"] = _nested_text(parsed_contact, "organization_website") or _compact_text(parsed.get("organization_website") or parsed.get("issuer_website"))
    contact_info["registered_office"] = _nested_text(parsed_contact, "registered_office") or _compact_text(parsed.get("registered_office"))
    contact_info["CIN"] = _nested_text(parsed_contact, "CIN") or _compact_text(parsed.get("CIN"))

    description = _compact_text(parsed.get("description")) or _compact_text(parsed.get("summary")) or _build_description(normalized_text, structured, key_facts)
    if not description:
        description = _build_description(normalized_text, structured, key_facts)
    structured["description"] = description

    return structured


def _looks_like_noisy_extracted_text(text: str | None) -> bool:
    if not text:
        return False

    normalized = str(text).strip()
    lowered = normalized.lower()

    noisy_markers = [
        "mode of tendering",
        "cover-i",
        "cover-ii",
        "tender id no.",
        "tender reference no.",
        "page ",
        "document download start",
        "bid security",
        "qualification information",
    ]

    if any(marker in lowered for marker in noisy_markers):
        return True

    if len(normalized.split()) > 28:
        return True

    return False


def _build_concise_summary(details: Dict[str, Any]) -> str | None:
    parts = []

    title = _compact_text(details.get("title"))
    organization = _compact_text(details.get("organization"))
    reference_no = _compact_text(details.get("reference_no"))
    deadline = _compact_text(details.get("deadline"))
    budget = _compact_text(details.get("budget"))
    location = _compact_text(details.get("location"))

    if title:
        parts.append(title)
    if organization and organization.lower() not in (title or "").lower():
        parts.append(f"issued by {organization}")
    if reference_no:
        parts.append(f"Ref: {reference_no}")
    if location:
        parts.append(f"Location: {location}")
    if deadline:
        parts.append(f"Deadline/validity: {deadline}")
    if budget:
        parts.append(f"Budget/EMD: {budget}")

    if not parts:
        return None

    if len(parts) == 1:
        return parts[0]

    return ". ".join(parts[:3]) + (". " if len(parts) > 3 else "") + ". ".join(parts[3:])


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

    tender_ref_match = re.search(r"Tender\s*reference\s*No\.?\s*[:\-]?\s*([A-Z0-9][A-Z0-9_./\-() ]{6,})", joined, re.IGNORECASE)
    if tender_ref_match and not facts["reference_no"]:
        facts["reference_no"] = tender_ref_match.group(1).strip()

    tender_id_match = re.search(r"Tender\s*ID\s*No\.?\s*[:\-]?\s*([A-Z0-9][A-Z0-9_./\-() ]{4,})", joined, re.IGNORECASE)
    if tender_id_match and not facts["tender_id"]:
        facts["tender_id"] = tender_id_match.group(1).strip()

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
        line for line in lines if any(token in line.lower() for token in ["district", "manipur", "project", "division", "office", "address", "loktak"])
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


def parse_tender_details_with_grok(text: str) -> Dict[str, Any]:
    """Use Grok to structure tender details from OCR text."""

    normalized_text = _normalize_ocr_text(text)
    text_preview = normalized_text[:12000]
    prompt_template = _load_prompt_template()
    prompt = prompt_template.replace("{{TENDER_TEXT}}", text_preview)

    if not GROK_API_KEY:
        raise ValueError("GROK_API_KEY is not configured")

    payload = json.dumps({
        "model": GROK_MODEL,
        "messages": [
            {"role": "system", "content": "You extract tender details and respond with strict JSON only."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.1,
        "stream": False,
        "response_format": {"type": "json_object"},
    }).encode("utf-8")

    request = urllib.request.Request(
        f"{GROK_BASE_URL.rstrip('/')}/chat/completions",
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {GROK_API_KEY}",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            raw_response = response.read().decode("utf-8")
            response_data = json.loads(raw_response)
            content = response_data["choices"][0]["message"]["content"]
            parsed = json.loads(_extract_json_block(content))

            return _merge_structured_tender(parsed, normalized_text)
    except (urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError, ValueError):
        fallback = _fallback_heuristic_parser(normalized_text)
        return _merge_structured_tender(fallback, normalized_text)


def parse_tender_details(text: str) -> Dict[str, Any]:
    return parse_tender_details_with_grok(text)


def parse_tender_details_with_ollama(text: str) -> Dict[str, Any]:
    """Backward-compatible alias for older profiling and tooling code."""

    return parse_tender_details_with_grok(text)


def extract_tender_details(file_path: str) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Tender file not found: {file_path}")

    text = extract_text_from_pdf(file_path)

    if not text or len(text.strip()) < 50:
        raise ValueError("Unable to extract meaningful text from the tender document")

    details = parse_tender_details(text)
    if not details.get("title"):
        first_lines = [line.strip() for line in text.splitlines() if line.strip()][:5]
        if first_lines:
            details["title"] = first_lines[0][:160]

    return details


if __name__ == "__main__":
    if len(sys.argv) > 1:
        file_path = sys.argv[1]
        try:
            result = extract_tender_details(file_path)
            print(json.dumps(result, indent=2))
        except Exception as e:
            print(json.dumps({"error": str(e)}, indent=2))
