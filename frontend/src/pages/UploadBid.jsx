import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";
import Navbar from "../components/Navbar";
import StatusBadge from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";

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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {loading ? <p className="text-sm text-slate-500">Loading tender...</p> : null}
        {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

        {tender ? (
          <>
            <section className="rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Bid submission</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.04em] text-slate-900">{tender.title}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">{tender.description || "No description provided."}</p>
            </section>

            <Card>
              <CardHeader>
                <CardTitle>Bid upload</CardTitle>
                <CardDescription>Upload the bidder document for this tender.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form className="flex flex-col gap-3 sm:flex-row sm:items-center" onSubmit={handleSubmit}>
                  <Input onChange={(event) => setFile(event.target.files?.[0] || null)} type="file" required />
                  <Button disabled={submitting} type="submit">
                    {submitting ? "Submitting..." : "Submit bid"}
                  </Button>
                </form>
                {statusMessage ? <p className="text-sm font-medium text-emerald-600">{statusMessage}</p> : null}
                {latestSubmission ? (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Latest status</span>
                    <StatusBadge status={latestSubmission.final_status} />
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tender criteria</CardTitle>
                <CardDescription>Reference the extracted eligibility requirements before submitting.</CardDescription>
              </CardHeader>
              <CardContent>
                {formatCriteria(tender.criteria_json).length ? (
                <div className="grid gap-3">
                  {formatCriteria(tender.criteria_json).map((criterion, index) => (
                    <div className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4" key={criterion.key || index}>
                      <span className="text-sm font-semibold text-slate-900">{criterion.key || criterion.label || `Criterion ${index + 1}`}</span>
                      <span className="text-right text-sm text-slate-600">
                        {typeof criterion.value === "string" ? criterion.value : JSON.stringify(criterion.value)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Criteria are not yet populated for this tender.</p>
              )}
              </CardContent>
            </Card>

            {latestSubmission?.results?.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>Criterion breakdown</CardTitle>
                  <CardDescription>Review each evaluated criterion and supporting evidence status.</CardDescription>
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
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                      {latestSubmission.results.map((result) => (
                        <tr key={result.id} className="align-top">
                          <td className="px-5 py-4 font-medium text-slate-900">{result.criterion_label}</td>
                          <td className="px-5 py-4">{result.value_found || "-"}</td>
                          <td className="px-5 py-4">
                            <StatusBadge status={result.admin_override || result.status} />
                          </td>
                          <td className="px-5 py-4">{result.reason || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </CardContent>
              </Card>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}
