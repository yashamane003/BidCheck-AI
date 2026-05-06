import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";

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
    <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8 flex items-center justify-center bg-slate-50 text-slate-900">
      <Card className="w-full max-w-xl shadow-xl shadow-slate-900/5">
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">CRPF procurement division</p>
          <CardTitle className="text-3xl font-extrabold tracking-[-0.04em] text-slate-900">Sign in to continue</CardTitle>
          <CardDescription className="text-sm leading-6 text-slate-600">
            Access the tender evaluation workspace with the fixed administrator or bidder login below.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid gap-3 md:grid-cols-2">
            {demoCredentials.map((credential) => (
              <button
                key={credential.label}
                className="grid gap-1 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-sm"
                onClick={() => setForm({ email: credential.email, password: credential.password })}
                type="button"
              >
                <span className="text-sm font-semibold text-slate-900">{credential.label} login</span>
                <span className="text-sm text-slate-500">{credential.email}</span>
                <span className="text-sm text-slate-500">{credential.password}</span>
              </button>
            ))}
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="field">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Email</span>
              <Input name="email" onChange={handleChange} type="email" value={form.email} required />
            </label>

            <label className="field">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Password</span>
              <Input name="password" onChange={handleChange} type="password" value={form.password} required />
            </label>

            {error && <p className="text-sm font-medium text-rose-600">{error}</p>}

            <Button disabled={loading} type="submit" className="w-full">
              {loading ? "Signing in..." : "Login"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
