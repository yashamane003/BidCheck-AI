import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";
import Navbar from "../components/Navbar";
import StatusBadge from "../components/StatusBadge";
import TenderDetailsPanel from "../components/TenderDetailsPanel";
import { parseTenderCriteria } from "../lib/tenderPresentation";
import { buildTenderHighlights, buildTenderSections, formatDisplayValue } from "../lib/tenderDisplay";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";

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
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="space-y-5">
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Bid submission</p>
                  <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-slate-900 sm:text-4xl line-clamp-2">{tender.title}</h1>
                  <p className="max-w-4xl text-sm leading-6 text-slate-600 line-clamp-3">{tender.description || "No description provided."}</p>
                </div>
                <div className="grid gap-3">
                  {buildTenderHighlights(parseTenderCriteria(tender.criteria_json) || tender).map((item) => (
                    <div key={item.label} className="grid w-full grid-cols-[minmax(11rem,0.26fr)_minmax(0,1fr)] items-stretch gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
                      <div className="flex items-center text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-slate-500">
                        {item.label}
                      </div>
                      <div className="min-w-0 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-800 break-words">
                        {formatDisplayValue(item.value) || "Not provided"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <div className="space-y-6">
              <Card className="h-fit border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Tender details</CardTitle>
                  <CardDescription>Read the extracted requirements in a clean format before uploading.</CardDescription>
                </CardHeader>
                <CardContent>
                  <TenderDetailsPanel
                    sections={buildTenderSections(parseTenderCriteria(tender.criteria_json) || tender)}
                    emptyMessage="No structured tender details have been published yet."
                    collapsed
                    initialItemsPerSection={3}
                  />
                </CardContent>
              </Card>

              <Card className="h-fit border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Bid upload</CardTitle>
                  <CardDescription>Upload your bid document after reviewing tender details above.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <form className="space-y-3" onSubmit={handleSubmit}>
                    <label className="block space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Bid document</span>
                      <Input onChange={(event) => setFile(event.target.files?.[0] || null)} type="file" required />
                    </label>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <Button disabled={submitting} type="submit">
                        {submitting ? "Submitting..." : "Submit bid"}
                      </Button>
                      {file ? <p className="text-sm text-slate-600">Selected: <span className="font-medium text-slate-900">{file.name}</span></p> : null}
                    </div>
                  </form>
                  {statusMessage ? <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{statusMessage}</p> : null}
                  {latestSubmission ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Latest status</span>
                      <StatusBadge status={latestSubmission.final_status} />
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>

            {latestSubmission?.results?.length ? (
              <Card className="border-slate-200 bg-white shadow-sm">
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
                          <td className="px-5 py-4">{formatDisplayValue(result.value_found) || "-"}</td>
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
