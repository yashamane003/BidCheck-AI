import { useState } from "react";
import api from "../api/axios";
import TenderDetailsPanel from "./TenderDetailsPanel";
import { buildTenderSections } from "../lib/tenderDisplay";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

export default function TenderExtraction({ tenderId, onApproved }) {
  const [extraction, setExtraction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [criteria, setCriteria] = useState(null);

  const handleExtract = async () => {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const { data } = await api.post(`/api/extractions/${tenderId}/extract`);
      setExtraction(data);
      
      setCriteria({
        eligibility_requirements: data.extractedDetails?.eligibility_requirements || [],
        evaluation_criteria: data.extractedDetails?.evaluation_criteria || [],
        required_documents: data.extractedDetails?.required_documents || [],
        deadline: data.extractedDetails?.deadline || null,
        budget: data.extractedDetails?.budget || null,
        contact_info: data.extractedDetails?.contact_info || null,
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Extraction failed");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!criteria) {
      setError("No extracted criteria available to approve.");
      return;
    }

    setError("");
    setSuccess("");
    setApproving(true);

    try {
      await api.post(`/api/extractions/${tenderId}/approve`, {
        criteria,
      });

      setSuccess("Tender details approved and saved!");
      setExtraction(null);
      setCriteria(null);

      if (onApproved) {
        onApproved();
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Approval failed");
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-4">
      {!extraction ? (
        <div>
          <Button
            onClick={handleExtract}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            {loading ? "Extracting..." : "Extract Details from PDF"}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Extracted Details Preview</CardTitle>
              <CardDescription>Review the structured tender details before approval.</CardDescription>
            </CardHeader>
            <CardContent>
              <TenderDetailsPanel sections={buildTenderSections(extraction.extractedDetails)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Review & finalize</CardTitle>
              <CardDescription>The extracted structure will be saved as the tender criteria.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-medium text-slate-900">Ready for approval</p>
                <p className="mt-1 leading-6">Approve the extracted tender details to save them in a structured format for bidders and admin review.</p>
              </div>

              {error && <p className="text-sm font-medium text-rose-600">{error}</p>}
              {success && <p className="text-sm font-medium text-emerald-600">{success}</p>}

              <div className="flex gap-3">
                <Button
                  onClick={handleApprove}
                  disabled={approving}
                  className="flex-1"
                >
                  {approving ? "Approving..." : "Approve & Save"}
                </Button>
                <Button
                  onClick={() => {
                    setExtraction(null);
                    setCriteria(null);
                  }}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
