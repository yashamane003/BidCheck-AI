const colorMap = {
  ELIGIBLE: { background: "#102014", color: "#6dd38d", border: "#1f3b28" },
  PASS: { background: "#102014", color: "#6dd38d", border: "#1f3b28" },
  NOT_ELIGIBLE: { background: "#221111", color: "#f27b7b", border: "#3d1f1f" },
  FAIL: { background: "#221111", color: "#f27b7b", border: "#3d1f1f" },
  REVIEW: { background: "#231d12", color: "#f1c16b", border: "#3b3120" },
  PENDING: { background: "#191919", color: "#9d9d9d", border: "#2c2c2c" },
};

export default function StatusBadge({ status }) {
  const palette = colorMap[status] || colorMap.PENDING;

  return (
    <span
      className="status-badge"
      style={{
        backgroundColor: palette.background,
        color: palette.color,
        borderColor: palette.border,
      }}
    >
      {status}
    </span>
  );
}
