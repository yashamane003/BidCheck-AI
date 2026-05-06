import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      await api.post("/api/auth/register", {
        email: form.email,
        password: form.password,
        role: "bidder",
      });
      setSuccess("Account created successfully. Redirecting to login...");
      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1000);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">CRPF procurement division</p>
        <h1 className="page-title">Create an account</h1>
        <p className="page-copy">
          Register a bidder account to access the tender evaluation workspace.
        </p>

        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="field">
            <span className="field__label">Email</span>
            <input
              className="input"
              name="email"
              onChange={handleChange}
              type="email"
              value={form.email}
              required
            />
          </label>

          <label className="field">
            <span className="field__label">Password</span>
            <input
              className="input"
              name="password"
              onChange={handleChange}
              type="password"
              value={form.password}
              required
            />
          </label>

          <label className="field">
            <span className="field__label">Confirm password</span>
            <input
              className="input"
              name="confirmPassword"
              onChange={handleChange}
              type="password"
              value={form.confirmPassword}
              required
            />
          </label>

          {error ? <p className="message message--error">{error}</p> : null}
          {success ? <p className="message message--success">{success}</p> : null}

          <button className="button button--primary button--block" disabled={loading} type="submit">
            {loading ? "Creating account..." : "Sign up"}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link className="link" to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
