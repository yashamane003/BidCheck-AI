import { useState, useEffect, useRef } from "react";
import api from "../api/axios";
import TenderDetailsPanel from "./TenderDetailsPanel";
import { buildTenderSections } from "../lib/tenderDisplay";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";

export default function TenderDraftExtractor({ onExtracted }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState("");
  const [extractedDetails, setExtractedDetails] = useState(null);
  const [extractionProgress, setExtractionProgress] = useState(0);
  const [extractionLogs, setExtractionLogs] = useState([]);
  const [jobId, setJobId] = useState(null);
  const pollIntervalRef = useRef(null);

  // Poll for extraction status
  const pollExtractionStatus = async (jId) => {
    if (!jId) return;

    try {
      const { data } = await api.get(`/api/extractions/job/${jId}`);

      if (data.status === "completed") {
        setExtractedDetails(data.extractedDetails);
        setExtractionProgress(100);
        setExtracting(false);
        setJobId(null);

        if (onExtracted) {
          onExtracted(data.extractedDetails, file);
        }

        // Clear polling
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
      } else if (data.status === "failed") {
        setError(data.error || "Extraction failed");
        setExtracting(false);
        setJobId(null);

        // Clear polling
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
      } else if (data.status === "processing") {
        const progress = data.progress || 0;
        setExtractionProgress(progress);
        
        // Build status message
        let statusMsg = `Processing... ${progress}%`;
        if (data.currentPage && data.pageCount) {
          statusMsg = `OCR: Page ${data.currentPage}/${data.pageCount} (${progress}%)`;
        } else if (progress < 70) {
          statusMsg = `Extracting text with OCR... ${progress}%`;
        } else if (progress < 100) {
          statusMsg = `Processing with AI... ${progress}%`;
        }
        
        setExtractionLogs([statusMsg]);
      }
    } catch (err) {
      console.error("Failed to check extraction status:", err);
    }
  };

  // Start polling when job is submitted
  useEffect(() => {
    if (jobId && extracting) {
      // Poll immediately and then every 2 seconds
      pollExtractionStatus(jobId);
      pollIntervalRef.current = setInterval(() => pollExtractionStatus(jobId), 2000);

      return () => {
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
      };
    }
  }, [jobId, extracting]);

  const handleExtract = async () => {
    if (!file) {
      setError("Choose a PDF before extracting details.");
      return;
    }

    setError("");
    setLoading(true);
    setExtracting(true);
    setExtractionProgress(0);
    setExtractionLogs([]);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const { data } = await api.post("/api/tenders/extract", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (data.status === "completed" && data.extractedDetails) {
        setExtractedDetails(data.extractedDetails);
        setExtractionProgress(100);
        setExtracting(false);
        setJobId(null);

        if (onExtracted) {
          onExtracted(data.extractedDetails, file);
        }

        setExtractionLogs(["Extraction completed locally without Redis queue."]);
        return;
      }

      // Got job ID, now start polling
      setJobId(data.jobId);
      setExtractionLogs([`Extraction queued (Job ID: ${data.jobId})`]);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to start extraction");
      setExtracting(false);
      setLoading(false);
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
              setExtractionProgress(0);
              setExtractionLogs([]);
            }}
            disabled={extracting}
          />
        </label>

        {file ? <p className="text-sm text-slate-600">Selected file: {file.name}</p> : null}
        {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

        <Button onClick={handleExtract} disabled={loading || !file || extracting} type="button">
          {loading ? "Queuing..." : extracting ? "Extracting..." : "Extract details"}
        </Button>

        {/* Extraction Progress */}
        {extracting && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900">Extraction in Progress</h4>

            {/* Progress bar */}
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-xs font-medium text-slate-600">Progress</span>
                <span className="text-xs font-semibold text-slate-900">{extractionProgress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${extractionProgress}%` }}
                />
              </div>
            </div>

            {/* Status logs */}
            {extractionLogs.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-600">Status</p>
                <div className="text-xs space-y-1 text-slate-600 max-h-24 overflow-y-auto">
                  {extractionLogs.map((log, idx) => (
                    <div key={idx} className="text-xs text-slate-600">
                      • {log}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-slate-500 italic">This typically takes 15-45 seconds depending on PDF size and complexity.</p>
          </div>
        )}

        {/* Extracted Details Preview */}
        {extractedDetails && !extracting ? <TenderDetailsPanel sections={buildTenderSections(extractedDetails)} /> : null}
      </CardContent>
    </Card>
  );
}
