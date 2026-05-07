import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api/axios";
import DashboardLayout from "../components/layout/DashboardLayout";
import TenderDraftExtractor from "../components/TenderDraftExtractor";
import TenderExtraction from "../components/TenderExtraction";
import { parseTenderCriteria } from "../lib/tenderPresentation";
import { buildTenderHighlights, formatDisplayValue } from "../lib/tenderDisplay";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [tenders, setTenders] = useState([]);
  const [form, setForm] = useState({ title: "", description: "", file: null, criteriaData: null });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const location = useLocation();
  const currentPath = location.pathname;
  const section = currentPath.endsWith("published-tenders")
    ? "published-tenders"
    : currentPath.endsWith("create-tender")
    ? "create-tender"
    : "overview";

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
    if (form.criteriaData) {
      formData.append("criteria_json", JSON.stringify(form.criteriaData));
    }

    try {
      setSubmitting(true);
      await api.post("/api/tenders", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSuccess("Tender created successfully.");
      setForm({ title: "", description: "", file: null, criteriaData: null });
      await loadTenders();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to create tender");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDraftExtracted = (extractedDetails, file) => {
    setError("");
    setSuccess("");

    const criteria = {
      title: extractedDetails?.title || "",
      description: extractedDetails?.description || "",
      deadline: extractedDetails?.deadline || null,
      budget: extractedDetails?.budget || null,
      required_documents: extractedDetails?.required_documents || [],
      evaluation_criteria: extractedDetails?.evaluation_criteria || [],
      eligibility_requirements: extractedDetails?.eligibility_requirements || [],
      contact_info: extractedDetails?.contact_info || null,
    };

    setForm((current) => ({
      ...current,
      title: criteria.title || current.title,
      description: criteria.description || current.description,
      file,
      criteriaData: criteria,
    }));
  };

  const handleDeleteTender = async (tender) => {
    const confirmed = window.confirm(`Delete published tender \"${tender.title}\"?`);
    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(tender.id);
      await api.delete(`/api/tenders/${tender.id}`);
      setSuccess("Tender deleted successfully.");
      await loadTenders();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to delete tender");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardLayout
      eyebrow="Admin workspace"
      title="Admin dashboard"
      description="Create tenders, monitor bids, and review submissions from one place."
      navigation={[
        { path: "/admin/overview", label: "Overview", description: "Quick system snapshot" },
        { path: "/admin/create-tender", label: "Create tender", description: "Publish a new package" },
        { path: "/admin/published-tenders", label: "Published tenders", description: "All live tenders" },
      ]}
    >
      <div>
        <section className="mb-8 rounded-lg bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold">Admin dashboard</h2>
          <p className="mt-2 text-sm text-slate-600">Create tenders, monitor bids, and review submissions from one place.</p>
        </section>
      </div>

      {section === "overview" ? (
      <section className="mb-8 rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm" id="overview">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">At a glance</p>
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="summary-card">
            <CardContent className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Published tenders</div>
              <div className="text-3xl font-extrabold text-slate-900">{tenders.length}</div>
            </CardContent>
          </Card>
          <Card className="summary-card">
            <CardContent className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Ready for review</div>
              <div className="text-3xl font-extrabold text-slate-900">{tenders.reduce((total, tender) => total + Number(tender.submission_count || 0), 0)}</div>
            </CardContent>
          </Card>
          <Card className="summary-card">
            <CardContent className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Drafts</div>
              <div className="text-3xl font-extrabold text-slate-900">{loading ? "..." : "0"}</div>
            </CardContent>
          </Card>
        </div>
      </section>
      ) : null}

      {loading ? <p className="mb-4 text-sm text-slate-500">Loading dashboard...</p> : null}
      {error ? <p className="mb-4 text-sm font-medium text-rose-600">{error}</p> : null}

      {section === "create-tender" ? (
      <section className="mb-8 space-y-4" id="create-tender">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Create tender</h2>
          <p className="text-sm leading-6 text-slate-600">Publish a new procurement package for bidder submissions.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Create tender</CardTitle>
            <CardDescription>Publish a new procurement package for bidder submissions.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <TenderDraftExtractor onExtracted={handleDraftExtracted} />

            <form className="space-y-4" onSubmit={handleSubmit}>
              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Title</span>
                <Input name="title" onChange={handleChange} required type="text" value={form.title} />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Description</span>
                <Textarea name="description" onChange={handleChange} rows="5" value={form.description} />
              </label>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                {form.file ? (
                  <p><span className="font-semibold text-slate-800">Selected file:</span> {form.file.name}</p>
                ) : (
                  <p>No tender PDF selected yet. Use the extractor above to upload and parse the document first.</p>
                )}
              </div>

              {form.criteriaData ? (
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.08em] text-blue-700">Structured extraction ready</div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {buildTenderHighlights(form.criteriaData).map((item) => (
                      <div key={item.label} className="rounded-2xl border border-blue-100 bg-white p-3">
                        <div className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-slate-500">{item.label}</div>
                        <div className="mt-1 text-sm font-medium leading-6 text-slate-900">{formatDisplayValue(item.value)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}
              {success ? <p className="text-sm font-medium text-emerald-600">{success}</p> : null}

              <Button disabled={submitting} type="submit">
                {submitting ? "Creating..." : "Create tender"}
              </Button>
            </form>

            {tenders.length > 0 && (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Extract from existing tender</h3>
                  <p className="mt-1 text-sm text-slate-500">Use an already published tender as a reference for extraction or approval.</p>
                </div>
                <div className="space-y-3">
                  {tenders.slice(0, 3).map((tender) => (
                    <Card key={tender.id} className="p-4 bg-white">
                      <p className="text-sm font-medium text-slate-900">{tender.title}</p>
                      <p className="text-xs text-slate-500 mt-1">ID: {tender.id}</p>
                      <div className="mt-3">
                        <TenderExtraction tenderId={tender.id} onApproved={() => loadTenders()} />
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
      ) : null}

      {section === "published-tenders" ? (
      <section className="space-y-4" id="published-tenders">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Published tenders</h2>
          <p className="text-sm leading-6 text-slate-600">Review tenders already available to bidders.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tenders.map((tender) => (
            <Card key={tender.id} className="flex h-full flex-col justify-between border-slate-200 bg-white shadow-sm min-h-[220px]">
              <CardHeader className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-lg leading-tight text-slate-900 line-clamp-2">{tender.title}</CardTitle>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    ID {tender.id}
                  </span>
                </div>
                <CardDescription className="line-clamp-3">{tender.description || "No description provided."}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2 text-sm text-slate-600">
                  <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-3 py-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Submissions</span>
                    <span className="font-semibold text-slate-900">{tender.submission_count || 0}</span>
                  </div>
                  {buildTenderHighlights(parseTenderCriteria(tender.criteria_json) || tender).slice(0, 3).map((item) => (
                    <div key={item.label} className="flex items-start justify-between gap-4 rounded-2xl bg-slate-50 px-3 py-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{item.label}</span>
                      <span className="max-w-[60%] text-right text-sm font-medium leading-6 text-slate-900">{formatDisplayValue(item.value)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => navigate(`/admin/tenders/${tender.id}`)} type="button" variant="secondary">
                    View submissions
                  </Button>
                  <Button
                    onClick={() => handleDeleteTender(tender)}
                    type="button"
                    variant="destructive"
                    disabled={deletingId === tender.id}
                  >
                    {deletingId === tender.id ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
      ) : null}
    </DashboardLayout>
  );
}
