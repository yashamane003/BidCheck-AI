import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

const demoCredentials = [
  { label: "Admin", email: "admin@crpf.local", password: "Admin@123" },
  { label: "Bidder", email: "bidder@crpf.local", password: "Bidder@123" },
];

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await api.post("/api/auth/login", form);
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      navigate(data.user.role === "admin" ? "/admin" : "/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">CRPF procurement division</p>
        <h1 className="page-title">Sign in to continue</h1>
        <p className="page-copy">
          Access the tender evaluation workspace with the fixed administrator or bidder login below.
        </p>

        <div className="credential-panel">
          {demoCredentials.map((credential) => (
            <button
              key={credential.label}
              className="credential-card"
              onClick={() => setForm({ email: credential.email, password: credential.password })}
              type="button"
            >
              <span className="credential-card__title">{credential.label} login</span>
              <span className="credential-card__value">{credential.email}</span>
              <span className="credential-card__value">{credential.password}</span>
            </button>
          ))}
        </div>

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

          {error && <p className="message message--error">{error}</p>}

          <button className="button button--primary button--block" disabled={loading} type="submit">
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}
