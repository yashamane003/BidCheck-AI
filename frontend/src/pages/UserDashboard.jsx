import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api/axios";
import DashboardLayout from "../components/layout/DashboardLayout";
import StatusBadge from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { parseTenderCriteria } from "../lib/tenderPresentation";
import { buildTenderHighlights, formatDisplayValue } from "../lib/tenderDisplay";

export default function UserDashboard() {
  const navigate = useNavigate();
  const [tenders, setTenders] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadTenders = async () => {
      try {
        const [tendersResponse, submissionsResponse] = await Promise.all([
          api.get("/api/tenders"),
          api.get("/api/submissions/mine"),
        ]);

        setTenders(tendersResponse.data);
        setSubmissions(submissionsResponse.data);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Failed to load tenders");
      } finally {
        setLoading(false);
      }
    };

    loadTenders();
  }, []);

  const location = useLocation();
  const currentPath = location.pathname;
  const section = currentPath.endsWith("open-tenders")
    ? "open-tenders"
    : currentPath.endsWith("my-submissions")
    ? "my-submissions"
    : "overview";

  return (
    <DashboardLayout
      eyebrow="Bidder workspace"
      title="Bidder dashboard"
      description="Track open tenders and your latest submissions from one place."
      navigation={[
        { path: "/dashboard/overview", label: "Overview", description: "Summary and quick status" },
        { path: "/dashboard/open-tenders", label: "Open tenders", description: "Available procurement packages" },
        { path: "/dashboard/my-submissions", label: "My submissions", description: "Documents already uploaded" },
      ]}
    >
      {section === "overview" ? (
        <section className="mb-8 rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-sm" id="overview">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">At a glance</p>
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="summary-card">
              <CardContent className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Open tenders</div>
                <div className="text-3xl font-extrabold text-slate-900">{tenders.length}</div>
              </CardContent>
            </Card>
            <Card className="summary-card">
              <CardContent className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">My submissions</div>
                <div className="text-3xl font-extrabold text-slate-900">{submissions.length}</div>
              </CardContent>
            </Card>
            <Card className="summary-card">
              <CardContent className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Latest status</div>
                <div className="text-2xl font-extrabold text-slate-900">{submissions[0]?.final_status || "No uploads yet"}</div>
              </CardContent>
            </Card>
          </div>
        </section>
      ) : null}

      {loading ? <p className="mb-4 text-sm text-slate-500">Loading dashboard...</p> : null}
      {error ? <p className="mb-4 text-sm font-medium text-rose-600">{error}</p> : null}

      {section === "open-tenders" ? (
        <section className="mb-8" id="open-tenders">
          <div className="mb-4 space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Open tenders</h2>
            <p className="text-sm leading-6 text-slate-600">Review available procurement opportunities and begin your submission workflow.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {tenders.map((tender) => (
              <Card key={tender.id} className="flex h-full flex-col justify-between border-slate-200 bg-white shadow-sm min-h-[220px]">
                <CardHeader className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                      <CardTitle className="text-lg leading-tight text-slate-900 line-clamp-2">{tender.title}</CardTitle>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Open
                    </span>
                  </div>
                    <CardDescription className="line-clamp-3">{tender.description || "No description provided."}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2 text-sm text-slate-600">
                    {buildTenderHighlights(parseTenderCriteria(tender.criteria_json) || tender).slice(0, 3).map((item) => (
                      <div key={item.label} className="flex items-start justify-between gap-4 rounded-2xl bg-slate-50 px-3 py-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{item.label}</span>
                        <span className="max-w-[60%] text-right text-sm font-medium leading-6 text-slate-900">{formatDisplayValue(item.value)}</span>
                      </div>
                    ))}
                  </div>
                  <Button onClick={() => navigate(`/upload/${tender.id}`)} type="button" className="w-full sm:w-auto">
                    Review and apply
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {section === "my-submissions" ? (
        <section className="space-y-4" id="my-submissions">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">My submissions</h2>
            <p className="text-sm leading-6 text-slate-600">Keep track of what you already uploaded and where each bid stands.</p>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-hidden rounded-[1.2rem] border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                      <th className="px-5 py-3">Tender</th>
                      <th className="px-5 py-3">Submitted at</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                    {submissions.map((submission) => (
                      <tr key={submission.id} className="align-top">
                        <td className="px-5 py-4 font-medium text-slate-900">{submission.tender_title || `Tender #${submission.tender_id}`}</td>
                        <td className="px-5 py-4">{new Date(submission.submitted_at).toLocaleString()}</td>
                        <td className="px-5 py-4">
                          <StatusBadge status={submission.final_status} />
                        </td>
                        <td className="px-5 py-4">
                          <Button onClick={() => navigate(`/upload/${submission.tender_id}`)} type="button" variant="secondary">
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {!submissions.length ? (
                      <tr>
                        <td className="px-5 py-10 text-center text-slate-500" colSpan="4">
                          No submissions yet. Use the open tenders section to start one.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </section>
      ) : null}
    </DashboardLayout>
  );
}
