import { Navigate } from "react-router-dom";

function decodeTokenPayload(token) {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(window.atob(payload));
  } catch {
    return null;
  }
}

export default function ProtectedRoute({ allowedRoles, children }) {
  const token = localStorage.getItem("token");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const payload = decodeTokenPayload(token);

  if (!payload?.role || !allowedRoles.includes(payload.role)) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    return <Navigate to="/login" replace />;
  }

  return children;
}
