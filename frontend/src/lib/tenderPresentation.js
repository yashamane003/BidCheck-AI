export function parseTenderCriteria(criteria) {
  if (!criteria) {
    return null;
  }

  if (typeof criteria === "object") {
    return criteria;
  }

  if (typeof criteria === "string") {
    try {
      return JSON.parse(criteria);
    } catch {
      return null;
    }
  }

  return null;
}

export function toList(value) {
  if (!value) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  return [String(value).trim()].filter(Boolean);
}

export function toText(value, fallback = "Not provided") {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  if (Array.isArray(value)) {
    const items = toList(value);
    return items.length ? items.join(" • ") : fallback;
  }

  if (typeof value === "object") {
    return fallback;
  }

  const text = String(value).trim();
  return text || fallback;
}

function hasDisplayValue(value) {
  if (value === null || value === undefined || value === "") {
    return false;
  }

  if (Array.isArray(value)) {
    return toList(value).length > 0;
  }

  if (typeof value === "object") {
    return Object.values(value).some((nestedValue) => hasDisplayValue(nestedValue));
  }

  return Boolean(String(value).trim());
}

export function getTenderSummary(details) {
  const tender = parseTenderCriteria(details) || details || {};
  const deadline = tender.deadline || {};
  const budget = tender.budget || {};
  const contactInfo = tender.contact_info || {};

  return {
    title: toText(tender.title, "Untitled tender"),
    description: toText(tender.description, "No description provided."),
    organization: toText(tender.organization || contactInfo.authority_name_designation || contactInfo.department),
    location: toText(tender.location || contactInfo.address),
    referenceNo: toText(tender.reference_no),
    tenderId: toText(tender.tender_id),
    nitNumber: toText(tender.nit_number),
    issueDate: toText(tender.issue_date),
    deadline: toText(deadline.bid_submission_closing || deadline.document_download_start || deadline.publishing_date),
    budget: toText(budget.estimated_cost || budget.bid_security_EMD || budget.cost_of_bid_document),
    documentsCount: toList(tender.required_documents).length,
    eligibilityCount: toList(tender.eligibility_requirements).length,
    evaluationCount: toList(tender.evaluation_criteria).length,
  };
}

export function buildTenderSections(details) {
  const tender = parseTenderCriteria(details) || details || {};
  const deadline = tender.deadline || {};
  const budget = tender.budget || {};
  const contactInfo = tender.contact_info || {};

  return [
    {
      title: "Overview",
      description: "Core tender identifiers and the most important summary fields.",
      items: [
        { label: "Title", value: tender.title },
        { label: "Organization", value: tender.organization || contactInfo.authority_name_designation || contactInfo.department },
        { label: "Reference number", value: tender.reference_no },
        { label: "Tender ID", value: tender.tender_id },
        { label: "NIT number", value: tender.nit_number },
        { label: "Issue date", value: tender.issue_date },
        { label: "Location", value: tender.location || contactInfo.address },
      ].filter((item) => hasDisplayValue(item.value)),
    },
    {
      title: "Schedule",
      description: "Key dates and bid milestones.",
      items: [
        { label: "Publishing date", value: deadline.publishing_date },
        { label: "Document download start", value: deadline.document_download_start },
        { label: "Bid submission start", value: deadline.bid_submission_start },
        { label: "Bid submission closing", value: deadline.bid_submission_closing },
        { label: "Offline submission closing", value: deadline.offline_submission_closing },
        { label: "Technical bid opening", value: deadline.technical_bid_opening },
        { label: "Price bid opening", value: deadline.price_bid_opening },
        { label: "Bid validity period", value: deadline.bid_validity_period },
        { label: "Completion period", value: deadline.completion_period },
        { label: "Pre-bid meeting", value: deadline.pre_bid_meeting },
      ].filter((item) => hasDisplayValue(item.value)),
    },
    {
      title: "Budget",
      description: "Estimated cost and payment-related details.",
      items: [
        { label: "Estimated cost", value: budget.estimated_cost },
        { label: "Bid security / EMD", value: budget.bid_security_EMD },
        { label: "Cost of bid document", value: budget.cost_of_bid_document },
        { label: "Payment in favour of", value: budget.payment_in_favour_of },
        { label: "Payment bank", value: budget.payment_bank },
      ].filter((item) => hasDisplayValue(item.value)),
    },
    {
      title: "Documents and eligibility",
      description: "Required submissions and who can apply.",
      items: [
        { label: "Required documents", value: toList(tender.required_documents) },
        { label: "Eligibility requirements", value: toList(tender.eligibility_requirements) },
        { label: "Evaluation criteria", value: toList(tender.evaluation_criteria) },
      ].filter((item) => hasDisplayValue(item.value)),
    },
    {
      title: "Contact",
      description: "Official contact and submission details.",
      items: [
        { label: "Authority name / designation", value: contactInfo.authority_name_designation },
        { label: "Department", value: contactInfo.department },
        { label: "Address", value: contactInfo.address },
        { label: "Email", value: contactInfo.email },
        { label: "Contact person", value: contactInfo.contact_person_name },
        { label: "Contact designation", value: contactInfo.contact_person_designation },
        { label: "Submission addresses", value: toList(contactInfo.submission_addresses) },
        { label: "Tender portal", value: contactInfo.tender_portal_url },
        { label: "Organization website", value: contactInfo.organization_website },
        { label: "Registered office", value: contactInfo.registered_office },
        { label: "CIN", value: contactInfo.CIN },
      ].filter((item) => hasDisplayValue(item.value)),
    },
  ];
}

export function getTenderHighlights(details) {
  const tender = parseTenderCriteria(details) || details || {};
  const contactInfo = tender.contact_info || {};
  const deadline = tender.deadline || {};
  const budget = tender.budget || {};

  return [
    { label: "Location", value: toText(tender.location || contactInfo.address) },
    { label: "Deadline", value: toText(deadline.bid_submission_closing || deadline.document_download_start || deadline.publishing_date) },
    { label: "Budget", value: toText(budget.estimated_cost || budget.bid_security_EMD) },
    { label: "Documents", value: String(toList(tender.required_documents).length) },
    { label: "Eligibility", value: String(toList(tender.eligibility_requirements).length) },
  ].filter((item) => hasDisplayValue(item.value));
}