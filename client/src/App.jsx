import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminDashboard from "./pages/AdminDashboard";
import Login from "./pages/Login";
import ManualReview from "./pages/ManualReview";
import SubmissionList from "./pages/SubmissionList";
import Signup from "./pages/Signup";
import UploadBid from "./pages/UploadBid";
import UserDashboard from "./pages/UserDashboard";
import "./App.css";

function getDefaultRoute() {
  const token = localStorage.getItem("token");

  if (!token) {
    return "/login";
  }

  try {
    const payload = JSON.parse(window.atob(token.split(".")[1]));
    return payload.role === "admin" ? "/admin" : "/dashboard";
  } catch {
    return "/login";
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate replace to={getDefaultRoute()} />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["bidder"]}>
              <UserDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/upload/:tenderId"
          element={
            <ProtectedRoute allowedRoles={["bidder"]}>
              <UploadBid />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/tenders/:id"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <SubmissionList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/submissions/:id"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <ManualReview />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
