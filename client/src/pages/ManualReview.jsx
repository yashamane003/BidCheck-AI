import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";
import Navbar from "../components/Navbar";
import StatusBadge from "../components/StatusBadge";

function toFileUrl(filePath) {
  return `http://localhost:5000/${String(filePath || "").replace(/\\/g, "/")}`;
}

export default function ManualReview() {
  const { id } = useParams();
  const [submission, setSubmission] = useState(null);
  const [overrides, setOverrides] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadSubmission = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/api/admin/submissions/${id}`);
      setSubmission(data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to load submission");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const initialize = async () => {
      await loadSubmission();
    };

    initialize();
  }, [loadSubmission]);

  const handleSave = async (resultId) => {
    const override = overrides[resultId];

    if (!override) {
      return;
    }

    try {
      setSavingId(resultId);
      setError("");
      const { data } = await api.patch(`/api/admin/results/${resultId}/override`, {
        override,
      });
      setMessage(`Submission status recalculated: ${data.final_status}`);
      await loadSubmission();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to save override");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-layout">
        {loading ? <p className="message">Loading submission...</p> : null}
        {error ? <p className="message message--error">{error}</p> : null}

        {submission ? (
          <>
            <section className="page-header">
              <h1 className="page-title">Manual review</h1>
              <p className="page-copy">{submission.tender_title}</p>
            </section>

            <section className="panel panel--split">
              <div>
                <p className="field__label">Bidder email</p>
                <p className="page-copy">{submission.email}</p>
              </div>
              <div>
                <p className="field__label">Current status</p>
                <StatusBadge status={submission.final_status} />
              </div>
              <div>
                <p className="field__label">Submitted at</p>
                <p className="page-copy">{new Date(submission.submitted_at).toLocaleString()}</p>
              </div>
              <div>
                <p className="field__label">Bidder file</p>
                <a className="link" href={toFileUrl(submission.bidder_file_path)} rel="noreferrer" target="_blank">
                  Download submission
                </a>
              </div>
            </section>

            {message ? <p className="message message--success">{message}</p> : null}

            <section className="panel">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Criterion</th>
                      <th>Value found</th>
                      <th>Status</th>
                      <th>Reason</th>
                      <th>Override</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submission.results.map((result) => (
                      <tr key={result.id}>
                        <td>{result.criterion_label}</td>
                        <td>{result.value_found || "-"}</td>
                        <td>
                          <StatusBadge status={result.admin_override || result.status} />
                        </td>
                        <td>{result.reason || "-"}</td>
                        <td>
                          {result.status === "REVIEW" ? (
                            <div className="override-cell">
                              <select
                                className="input"
                                onChange={(event) =>
                                  setOverrides((current) => ({
                                    ...current,
                                    [result.id]: event.target.value,
                                  }))
                                }
                                value={overrides[result.id] || result.admin_override || ""}
                              >
                                <option value="">Select</option>
                                <option value="PASS">PASS</option>
                                <option value="FAIL">FAIL</option>
                              </select>
                              <button
                                className="button button--secondary"
                                disabled={!overrides[result.id] || savingId === result.id}
                                onClick={() => handleSave(result.id)}
                                type="button"
                              >
                                {savingId === result.id ? "Saving..." : "Save"}
                              </button>
                            </div>
                          ) : (
                            <span className="muted-text">{result.admin_override || "-"}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!submission.results.length ? (
                      <tr>
                        <td className="table__empty" colSpan="5">
                          No criterion results are available yet for this submission.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
