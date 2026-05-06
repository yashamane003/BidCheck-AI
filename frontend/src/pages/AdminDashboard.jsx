import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import Navbar from "../components/Navbar";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [tenders, setTenders] = useState([]);
  const [form, setForm] = useState({ title: "", description: "", file: null });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTenders = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/api/tenders");
      setTenders(data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to load tenders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialize = async () => {
      await loadTenders();
    };

    initialize();
  }, []);

  const handleChange = (event) => {
    const { name, value, files } = event.target;
    setForm((current) => ({
      ...current,
      [name]: files ? files[0] || null : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.file) {
      setError("Select a tender file before creating the tender.");
      return;
    }

    const formData = new FormData();
    formData.append("title", form.title);
    formData.append("description", form.description);
    formData.append("file", form.file);

    try {
      setSubmitting(true);
      await api.post("/api/tenders", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSuccess("Tender created successfully.");
      setForm({ title: "", description: "", file: null });
      await loadTenders();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to create tender");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-layout page-layout--two-column">
        <section className="panel">
          <h1 className="page-title">Create tender</h1>
          <p className="page-copy">Publish a new procurement package for bidder submissions.</p>

          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span className="field__label">Title</span>
              <input className="input" name="title" onChange={handleChange} required type="text" value={form.title} />
            </label>

            <label className="field">
              <span className="field__label">Description</span>
              <textarea
                className="input input--textarea"
                name="description"
                onChange={handleChange}
                rows="5"
                value={form.description}
              />
            </label>

            <label className="field">
              <span className="field__label">Tender file</span>
              <input className="input" name="file" onChange={handleChange} required type="file" />
            </label>

            {error ? <p className="message message--error">{error}</p> : null}
            {success ? <p className="message message--success">{success}</p> : null}

            <button className="button button--primary" disabled={submitting} type="submit">
              {submitting ? "Creating..." : "Create tender"}
            </button>
          </form>
        </section>

        <section className="panel">
          <h2 className="section-title">Published tenders</h2>
          {loading ? <p className="message">Loading tenders...</p> : null}
          <div className="card-grid">
            {tenders.map((tender) => (
              <article className="card" key={tender.id}>
                <div className="card__body">
                  <h3 className="card__title">{tender.title}</h3>
                  <p className="card__text">{tender.description || "No description provided."}</p>
                  <p className="card__meta">Total submissions: {tender.submission_count}</p>
                </div>
                <button
                  className="button button--secondary"
                  onClick={() => navigate(`/admin/tenders/${tender.id}`)}
                  type="button"
                >
                  View submissions
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
