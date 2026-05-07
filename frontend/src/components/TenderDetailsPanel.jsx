import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { formatDisplayValue, formatLabel } from "../lib/tenderDisplay";

function renderValue(value) {
  if (Array.isArray(value)) {
    const items = value.map((it) => formatDisplayValue(it)).filter(Boolean);
    if (!items.length) return <p className="text-sm text-slate-500">Not provided</p>;

    return (
      <div className="flex flex-wrap gap-2">
        {items.map((text, idx) => (
          <div key={`${text}-${idx}`} className="inline-flex w-full items-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 shadow-sm sm:w-auto">
            <span className="break-words leading-6">{text}</span>
          </div>
        ))}
      </div>
    );
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([, v]) => formatDisplayValue(v));
    if (!entries.length) return <p className="text-sm text-slate-500">Not provided</p>;

    return (
      <div className="space-y-2">
        {entries.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-slate-500">{formatLabel(k)}</div>
            <div className="mt-2 text-sm leading-6 text-slate-700 break-words">{formatDisplayValue(v) || "Not provided"}</div>
          </div>
        ))}
      </div>
    );
  }

  const text = formatDisplayValue(value);
  return text ? <p className="text-sm leading-6 text-slate-700 break-words">{text}</p> : <p className="text-sm text-slate-500">Not provided</p>;
}

export default function TenderDetailsPanel({
  sections = [],
  emptyMessage = "No tender details available.",
  collapsed = false,
  initialItemsPerSection = 3,
}) {
  const [expandedSections, setExpandedSections] = useState({});

  if (!sections.length) {
    return (
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardContent className="py-8 text-sm text-slate-500">{emptyMessage}</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <Card key={section.title} className="overflow-hidden border-slate-200 bg-white shadow-sm">
          <CardHeader className="border-b border-slate-100 bg-slate-50/60 px-5 py-4">
            <CardTitle className="text-base font-semibold text-slate-900">{section.title}</CardTitle>
            {section.description ? <p className="mt-1 text-sm leading-6 text-slate-500">{section.description}</p> : null}
          </CardHeader>
          <CardContent className="space-y-3 px-5 py-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(collapsed && !expandedSections[section.title]
                ? section.items.slice(0, initialItemsPerSection)
                : section.items
              ).map((item) => (
                <div key={item.label} className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 shadow-sm">
                  <div className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-slate-500">{item.label}</div>
                  <div className="mt-2 rounded-xl bg-white px-4 py-3 ring-1 ring-slate-100">
                    {renderValue(item.value)}
                  </div>
                </div>
              ))}
            </div>

            {collapsed && section.items.length > initialItemsPerSection ? (
              <div className="pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    setExpandedSections((current) => ({
                      ...current,
                      [section.title]: !current[section.title],
                    }))
                  }
                >
                  {expandedSections[section.title]
                    ? "Show less"
                    : `Show more (${section.items.length - initialItemsPerSection})`}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}