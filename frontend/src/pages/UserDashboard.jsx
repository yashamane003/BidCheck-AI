import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import Navbar from "../components/Navbar";

export default function UserDashboard() {
  const navigate = useNavigate();
  const [tenders, setTenders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadTenders = async () => {
      try {
        const { data } = await api.get("/api/tenders");
        setTenders(data);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Failed to load tenders");
      } finally {
        setLoading(false);
      }
    };

    loadTenders();
  }, []);

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-layout">
        <section className="page-header">
          <h1 className="page-title">Open tenders</h1>
          <p className="page-copy">Review available procurement opportunities and begin your submission workflow.</p>
        </section>

        {loading ? <p className="message">Loading tenders...</p> : null}
        {error ? <p className="message message--error">{error}</p> : null}

        <section className="card-grid">
          {tenders.map((tender) => (
            <article className="card" key={tender.id}>
              <div className="card__body">
                <h2 className="card__title">{tender.title}</h2>
                <p className="card__text">{tender.description || "No description provided."}</p>
              </div>
              <button
                className="button button--primary"
                onClick={() => navigate(`/upload/${tender.id}`)}
                type="button"
              >
                Apply
              </button>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
