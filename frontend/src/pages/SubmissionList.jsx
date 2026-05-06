import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api/axios";
import DashboardLayout from "../components/layout/DashboardLayout";
import StatusBadge from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";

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
    <DashboardLayout
      eyebrow="Admin workspace"
      title="Tender submissions"
      description="Review all bidder submissions for this tender and open manual review where required."
      navigation={[{ id: "submissions", label: "Submissions", description: "All submissions" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <Button
              key={filter}
              variant={activeFilter === filter ? "default" : "secondary"}
              onClick={() => setActiveFilter(filter)}
              type="button"
            >
              {filter}
              {filter !== "ALL" ? ` (${counts[filter] || 0})` : ""}
            </Button>
          ))}
        </div>

        {loading ? <p className="text-sm text-slate-500">Loading submissions...</p> : null}
        {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

        <Card>
          <CardHeader>
            <CardTitle>Submission list</CardTitle>
            <CardDescription>Filter by status and open a submission for manual review.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-hidden rounded-[1.2rem] border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    <th className="px-5 py-3">Bidder email</th>
                    <th className="px-5 py-3">Submitted at</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                  {filteredSubmissions.map((submission) => (
                    <tr key={submission.id} className="align-top">
                      <td className="px-5 py-4 font-medium text-slate-900">{submission.email}</td>
                      <td className="px-5 py-4">{new Date(submission.submitted_at).toLocaleString()}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={submission.final_status} />
                      </td>
                      <td className="px-5 py-4">
                        <Button onClick={() => navigate(`/admin/submissions/${submission.id}`)} type="button" variant="secondary">
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {!filteredSubmissions.length ? (
                    <tr>
                      <td className="px-5 py-10 text-center text-slate-500" colSpan="4">
                        No submissions available for the selected filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
