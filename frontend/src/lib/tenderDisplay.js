import { toList, toText, buildTenderSections, getTenderHighlights, getTenderSummary } from "./tenderPresentation";

export function formatDisplayValue(value) {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  if (Array.isArray(value)) {
    const items = toList(value);
    return items.length ? items.join(" • ") : "";
  }

  if (typeof value === "object") {
    // handle nested objects by extracting primitive descendants and joining them
    try {
      const values = [];
      const walk = (v) => {
        if (v === null || v === undefined || v === "") return;
        if (Array.isArray(v)) return v.forEach(walk);
        if (typeof v === "object") return Object.values(v).forEach(walk);
        values.push(String(v).trim());
      };
      walk(value);
      return values.join(" • ");
    } catch (e) {
      return "";
    }
  }

  return String(value).trim();
}

export function formatLabel(label) {
  if (!label && label !== 0) return "";
  const s = String(label);
  // replace underscores and hyphens, split camelCase, then title-case
  const withSpaces = s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  return withSpaces
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// re-export with the names other components expect
export { buildTenderSections, getTenderSummary };
export const buildTenderHighlights = getTenderHighlights;
export { getTenderHighlights };
