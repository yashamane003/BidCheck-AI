import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";
import DashboardLayout from "../components/layout/DashboardLayout";
import StatusBadge from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";

function toFileUrl(filePath) {
  const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:5001";
  return `${apiBase}/${String(filePath || "").replace(/\\/g, "/")}`;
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
    <DashboardLayout
      eyebrow="Admin workspace"
      title="Manual review"
      description="Inspect and override criteria for a single submission."
      navigation={[{ id: "manual-review", label: "Review", description: "Manual submission review" }]}
    >
      <div className="space-y-6">
        {loading ? <p className="text-sm text-slate-500">Loading submission...</p> : null}
        {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

        {submission ? (
          <>
            <section className="rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Manual review</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.04em] text-slate-900">Manual review</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{submission.tender_title}</p>
            </section>

            <Card>
              <CardContent className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Bidder email</p>
                <p className="text-sm font-medium text-slate-900">{submission.email}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Current status</p>
                <StatusBadge status={submission.final_status} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Submitted at</p>
                <p className="text-sm font-medium text-slate-900">{new Date(submission.submitted_at).toLocaleString()}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Bidder file</p>
                <a className="text-sm font-semibold text-blue-700 hover:text-blue-800" href={toFileUrl(submission.bidder_file_path)} rel="noreferrer" target="_blank">
                  Download submission
                </a>
              </div>
              </CardContent>
            </Card>

            {message ? <p className="text-sm font-medium text-emerald-600">{message}</p> : null}

            <Card>
              <CardHeader>
                <CardTitle>Criterion review</CardTitle>
                <CardDescription>Mark uncertain criteria as pass or fail and recalculate the submission status.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
              <div className="overflow-hidden rounded-[1.2rem] border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                      <th className="px-5 py-3">Criterion</th>
                      <th className="px-5 py-3">Value found</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Reason</th>
                      <th className="px-5 py-3">Override</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                    {submission.results.map((result) => (
                      <tr key={result.id} className="align-top">
                        <td className="px-5 py-4 font-medium text-slate-900">{result.criterion_label}</td>
                        <td className="px-5 py-4">{result.value_found || "-"}</td>
                        <td className="px-5 py-4">
                          <StatusBadge status={result.admin_override || result.status} />
                        </td>
                        <td className="px-5 py-4">{result.reason || "-"}</td>
                        <td className="px-5 py-4">
                          {result.status === "REVIEW" ? (
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                              <select
                                className="flex h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 sm:w-40"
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
                              <Button
                                disabled={!overrides[result.id] || savingId === result.id}
                                onClick={() => handleSave(result.id)}
                                type="button"
                                variant="secondary"
                              >
                                {savingId === result.id ? "Saving..." : "Save"}
                              </Button>
                            </div>
                          ) : (
                            <span className="text-sm text-slate-500">{result.admin_override || "-"}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!submission.results.length ? (
                      <tr>
                        <td className="px-5 py-10 text-center text-slate-500" colSpan="5">
                          No criterion results are available yet for this submission.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
