import { useState } from "react";
import api from "../api/axios";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Textarea } from "./ui/textarea";

export default function TenderExtraction({ tenderId, onApproved }) {
  const [extraction, setExtraction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [criteria, setCriteria] = useState("");

  const handleExtract = async () => {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const { data } = await api.post(`/api/extractions/${tenderId}/extract`);
      setExtraction(data);
      
      // Pre-populate criteria field with extracted data
      setCriteria(
        JSON.stringify(
          {
            eligibility: data.extractedDetails.eligibility_requirements || [],
            evaluation: data.extractedDetails.evaluation_criteria || [],
            required_documents: data.extractedDetails.required_documents || [],
            deadline: data.extractedDetails.deadline || null,
            budget: data.extractedDetails.budget || null,
          },
          null,
          2
        )
      );
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Extraction failed");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!criteria.trim()) {
      setError("Please enter criteria details");
      return;
    }

    setError("");
    setSuccess("");
    setApproving(true);

    try {
      let parsedCriteria;
      try {
        parsedCriteria = JSON.parse(criteria);
      } catch {
        setError("Criteria must be valid JSON");
        setApproving(false);
        return;
      }

      await api.post(`/api/extractions/${tenderId}/approve`, {
        criteria: parsedCriteria,
      });

      setSuccess("Tender details approved and saved!");
      setExtraction(null);
      setCriteria("");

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
              <CardDescription>Review the details extracted from the tender document</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {extraction.extractedDetails.title && (
                <div>
                  <label className="text-sm font-semibold text-slate-700">Title</label>
                  <p className="text-sm text-slate-600">{extraction.extractedDetails.title}</p>
                </div>
              )}

              {extraction.extractedDetails.description && (
                <div>
                  <label className="text-sm font-semibold text-slate-700">Description</label>
                  <p className="text-sm text-slate-600">{extraction.extractedDetails.description}</p>
                </div>
              )}

              {extraction.extractedDetails.deadline && (
                <div>
                  <label className="text-sm font-semibold text-slate-700">Deadline</label>
                  <p className="text-sm text-slate-600">{extraction.extractedDetails.deadline}</p>
                </div>
              )}

              {extraction.extractedDetails.budget && (
                <div>
                  <label className="text-sm font-semibold text-slate-700">Budget</label>
                  <p className="text-sm text-slate-600">{extraction.extractedDetails.budget}</p>
                </div>
              )}

              {extraction.extractedDetails.eligibility_requirements && extraction.extractedDetails.eligibility_requirements.length > 0 && (
                <div>
                  <label className="text-sm font-semibold text-slate-700">Eligibility Requirements</label>
                  <ul className="text-sm text-slate-600 list-disc list-inside space-y-1">
                    {extraction.extractedDetails.eligibility_requirements.map((req, i) => (
                      <li key={i}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}

              {extraction.extractedDetails.evaluation_criteria && extraction.extractedDetails.evaluation_criteria.length > 0 && (
                <div>
                  <label className="text-sm font-semibold text-slate-700">Evaluation Criteria</label>
                  <ul className="text-sm text-slate-600 list-disc list-inside space-y-1">
                    {extraction.extractedDetails.evaluation_criteria.map((crit, i) => (
                      <li key={i}>{crit}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Review & Finalize Criteria</CardTitle>
              <CardDescription>Edit the criteria JSON as needed before approval</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={criteria}
                onChange={(e) => setCriteria(e.target.value)}
                rows={10}
                placeholder="Enter criteria as JSON"
                className="font-mono text-xs"
              />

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
                    setCriteria("");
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
