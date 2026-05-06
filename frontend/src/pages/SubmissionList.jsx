import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api/axios";
import Navbar from "../components/Navbar";
import StatusBadge from "../components/StatusBadge";

const filters = ["ALL", "ELIGIBLE", "NOT_ELIGIBLE", "REVIEW", "PENDING"];

export default function SubmissionList() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState([]);
  const [counts, setCounts] = useState({});
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSubmissions = async () => {
      try {
        const { data } = await api.get(`/api/admin/tenders/${id}/submissions`);
        setSubmissions(data.submissions);
        setCounts(data.counts);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Failed to load submissions");
      } finally {
        setLoading(false);
      }
    };

    loadSubmissions();
  }, [id]);

  const filteredSubmissions = useMemo(() => {
    if (activeFilter === "ALL") {
      return submissions;
    }
    return submissions.filter((submission) => submission.final_status === activeFilter);
  }, [activeFilter, submissions]);

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-layout">
        <section className="page-header">
          <h1 className="page-title">Tender submissions</h1>
          <p className="page-copy">Review all bidder submissions for this tender and open manual review where required.</p>
        </section>

        <div className="filter-bar">
          {filters.map((filter) => (
            <button
              key={filter}
              className={activeFilter === filter ? "button button--primary" : "button button--secondary"}
              onClick={() => setActiveFilter(filter)}
              type="button"
            >
              {filter}
              {filter !== "ALL" ? ` (${counts[filter] || 0})` : ""}
            </button>
          ))}
        </div>

        {loading ? <p className="message">Loading submissions...</p> : null}
        {error ? <p className="message message--error">{error}</p> : null}

        <section className="panel">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Bidder email</th>
                  <th>Submitted at</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubmissions.map((submission) => (
                  <tr key={submission.id}>
                    <td>{submission.email}</td>
                    <td>{new Date(submission.submitted_at).toLocaleString()}</td>
                    <td>
                      <StatusBadge status={submission.final_status} />
                    </td>
                    <td>
                      <button
                        className="button button--secondary"
                        onClick={() => navigate(`/admin/submissions/${submission.id}`)}
                        type="button"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
                {!filteredSubmissions.length ? (
                  <tr>
                    <td className="table__empty" colSpan="4">
                      No submissions available for the selected filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
