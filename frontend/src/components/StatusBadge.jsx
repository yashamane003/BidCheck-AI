const colorMap = {
  ELIGIBLE: "border-emerald-200 bg-emerald-50 text-emerald-700",
  PASS: "border-emerald-200 bg-emerald-50 text-emerald-700",
  NOT_ELIGIBLE: "border-rose-200 bg-rose-50 text-rose-700",
  FAIL: "border-rose-200 bg-rose-50 text-rose-700",
  REVIEW: "border-amber-200 bg-amber-50 text-amber-700",
  PENDING: "border-slate-200 bg-slate-100 text-slate-700",
};

export default function StatusBadge({ status }) {
  const normalized = String(status || "PENDING").toUpperCase();
  const palette = colorMap[normalized] || colorMap.PENDING;

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide ${palette}`}>
      {normalized.replaceAll("_", " ")}
    </span>
  );
}
