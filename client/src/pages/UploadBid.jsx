import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";
import Navbar from "../components/Navbar";
import StatusBadge from "../components/StatusBadge";

function formatCriteria(criteria) {
  if (!criteria) {
    return [];
  }

  return Array.isArray(criteria) ? criteria : Object.entries(criteria).map(([key, value]) => ({ key, value }));
}

export default function UploadBid() {
  const { tenderId } = useParams();
  const [tender, setTender] = useState(null);
  const [file, setFile] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [statusMessage, setStatusMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const latestSubmission = useMemo(
    () => submissions.find((submission) => Number(submission.tender_id) === Number(tenderId)) || null,
    [submissions, tenderId]
  );

  useEffect(() => {
    const loadPage = async () => {
      try {
        const [tenderResponse, submissionsResponse] = await Promise.all([
          api.get(`/api/tenders/${tenderId}`),
          api.get("/api/submissions/mine"),
        ]);

        setTender(tenderResponse.data);
        setSubmissions(submissionsResponse.data);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Failed to load tender");
      } finally {
        setLoading(false);
      }
    };

    loadPage();
  }, [tenderId]);

  const refreshMine = async () => {
    const { data } = await api.get("/api/submissions/mine");
    setSubmissions(data);
    return data;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setStatusMessage("");

    if (!file) {
      setError("Select a bid document before submitting.");
      return;
    }

    const formData = new FormData();
    formData.append("tender_id", tenderId);
    formData.append("file", file);

    try {
      setSubmitting(true);
      const { data } = await api.post("/api/submissions", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setStatusMessage(`Submission ${data.submission_id} created with status ${data.status}.`);
      await refreshMine();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to submit bid");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-layout">
        {loading ? <p className="message">Loading tender...</p> : null}
        {error ? <p className="message message--error">{error}</p> : null}

        {tender ? (
          <>
            <section className="page-header">
              <h1 className="page-title">{tender.title}</h1>
              <p className="page-copy">{tender.description || "No description provided."}</p>
            </section>

            <section className="panel">
              <h2 className="section-title">Bid upload</h2>
              <form className="form-inline" onSubmit={handleSubmit}>
                <input
                  className="input"
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                  type="file"
                  required
                />
                <button className="button button--primary" disabled={submitting} type="submit">
                  {submitting ? "Submitting..." : "Submit bid"}
                </button>
              </form>
              {statusMessage ? <p className="message message--success">{statusMessage}</p> : null}
              {latestSubmission ? (
                <div className="status-row">
                  <span className="field__label">Latest status</span>
                  <StatusBadge status={latestSubmission.final_status} />
                </div>
              ) : null}
            </section>

            <section className="panel">
              <h2 className="section-title">Tender criteria</h2>
              {formatCriteria(tender.criteria_json).length ? (
                <div className="criteria-list">
                  {formatCriteria(tender.criteria_json).map((criterion, index) => (
                    <div className="criteria-item" key={criterion.key || index}>
                      <span className="criteria-item__name">{criterion.key || criterion.label || `Criterion ${index + 1}`}</span>
                      <span className="criteria-item__value">
                        {typeof criterion.value === "string" ? criterion.value : JSON.stringify(criterion.value)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="message">Criteria are not yet populated for this tender.</p>
              )}
            </section>

            {latestSubmission?.results?.length ? (
              <section className="panel">
                <h2 className="section-title">Criterion breakdown</h2>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Criterion</th>
                        <th>Value found</th>
                        <th>Status</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {latestSubmission.results.map((result) => (
                        <tr key={result.id}>
                          <td>{result.criterion_label}</td>
                          <td>{result.value_found || "-"}</td>
                          <td>
                            <StatusBadge status={result.admin_override || result.status} />
                          </td>
                          <td>{result.reason || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}
