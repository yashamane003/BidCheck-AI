import { useState } from "react";
import api from "../api/axios";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";

export default function TenderDraftExtractor({ onExtracted }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [extractedDetails, setExtractedDetails] = useState(null);
  const [showRawText, setShowRawText] = useState(false);

  const handleExtract = async () => {
    if (!file) {
      setError("Choose a PDF before extracting details.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const { data } = await api.post("/api/tenders/extract", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setExtractedDetails(data.extractedDetails);

      if (onExtracted) {
        onExtracted(data.extractedDetails, file);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to extract tender details");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-slate-200 bg-slate-50">
      <CardHeader>
        <CardTitle>Extract details from PDF</CardTitle>
        <CardDescription>Upload the tender first, then extract title, description, and criteria before saving.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="space-y-2 block">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">Tender PDF</span>
          <Input
            accept="application/pdf"
            type="file"
            onChange={(event) => {
              const selectedFile = event.target.files?.[0] || null;
              setFile(selectedFile);
              setExtractedDetails(null);
              setError("");
            }}
          />
        </label>

        {file ? <p className="text-sm text-slate-600">Selected file: {file.name}</p> : null}
        {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

        <Button onClick={handleExtract} disabled={loading || !file} type="button">
          {loading ? "Extracting..." : "Extract details"}
        </Button>

        {extractedDetails ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900">Preview</h4>
            <div className="space-y-2 text-sm text-slate-700">
              {extractedDetails.title ? <p><span className="font-semibold">Title:</span> {extractedDetails.title}</p> : null}
              {extractedDetails.summary ? <p><span className="font-semibold">Summary:</span> {extractedDetails.summary}</p> : null}
              {extractedDetails.organization ? <p><span className="font-semibold">Organization:</span> {extractedDetails.organization}</p> : null}
              {extractedDetails.reference_no ? <p><span className="font-semibold">Reference No:</span> {extractedDetails.reference_no}</p> : null}
              {extractedDetails.tender_id ? <p><span className="font-semibold">Tender ID:</span> {extractedDetails.tender_id}</p> : null}
              {extractedDetails.description ? <p><span className="font-semibold">Description:</span> {extractedDetails.description}</p> : null}
              {extractedDetails.deadline ? <p><span className="font-semibold">Deadline:</span> {extractedDetails.deadline}</p> : null}
              {extractedDetails.budget ? <p><span className="font-semibold">Budget:</span> {extractedDetails.budget}</p> : null}
              {extractedDetails.emd ? <p><span className="font-semibold">EMD:</span> {extractedDetails.emd}</p> : null}
              {extractedDetails.location ? <p><span className="font-semibold">Location:</span> {extractedDetails.location}</p> : null}
              {extractedDetails.eligibility_requirements?.length ? (
                <p><span className="font-semibold">Eligibility:</span> {extractedDetails.eligibility_requirements.join(" | ")}</p>
              ) : null}
              {extractedDetails.required_documents?.length ? (
                <p><span className="font-semibold">Documents:</span> {extractedDetails.required_documents.join(" | ")}</p>
              ) : null}
              {extractedDetails.full_text_preview ? (
                <div className="pt-2">
                  <button
                    type="button"
                    className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 hover:text-slate-700"
                    onClick={() => setShowRawText((current) => !current)}
                  >
                    {showRawText ? "Hide raw OCR text" : "Show raw OCR text"}
                  </button>
                  {showRawText ? (
                    <div className="mt-2">
                      <p className="font-semibold text-slate-900">Text preview</p>
                      <p className="mt-1 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                        {extractedDetails.full_text_preview}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
