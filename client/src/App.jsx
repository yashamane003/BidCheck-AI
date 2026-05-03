import { useEffect, useRef, useState } from "react";
import "./App.css";

function UploadIcon() {
  return (
    <svg
      aria-hidden="true"
      className="upload-icon"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 15.5V6M12 6L8.75 9.25M12 6L15.25 9.25M6 17.75H18"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function truncateFilename(name) {
  if (name.length <= 22) {
    return name;
  }

  return `${name.slice(0, 19)}...`;
}

function BidderTags({ files }) {
  if (!files.length) {
    return null;
  }

  const visibleFiles = files.slice(0, 5);
  const hiddenCount = files.length - visibleFiles.length;

  return (
    <div className="file-tags" aria-live="polite">
      {visibleFiles.map((file) => (
        <span className="file-tag" key={`${file.name}-${file.lastModified}`}>
          {truncateFilename(file.name)}
        </span>
      ))}
      {hiddenCount > 0 && <span className="file-tag file-tag--more">+{hiddenCount} more</span>}
    </div>
  );
}

function App() {
  const tenderInputRef = useRef(null);
  const biddersInputRef = useRef(null);
  const errorTimerRef = useRef(null);

  const [tender, setTender] = useState(null);
  const [bidders, setBidders] = useState([]);
  const [error, setError] = useState("");
  const [buttonError, setButtonError] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  const openFileDialog = (inputRef) => {
    inputRef.current?.click();
  };

  const clearButtonError = () => {
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    setButtonError(false);
  };

  const triggerButtonError = () => {
    clearButtonError();
    setButtonError(true);
    errorTimerRef.current = setTimeout(() => {
      setButtonError(false);
      errorTimerRef.current = null;
    }, 2000);
  };

  const handleTenderChange = (event) => {
    setTender(event.target.files[0] || null);
    clearButtonError();
  };

  const handleBiddersChange = (event) => {
    setBidders(Array.from(event.target.files || []));
    clearButtonError();
  };

  const handleRowKeyDown = (event, inputRef) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openFileDialog(inputRef);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!tender || !bidders.length) {
      triggerButtonError();
      if (!tender) {
        openFileDialog(tenderInputRef);
      } else {
        openFileDialog(biddersInputRef);
      }
      return;
    }

    clearButtonError();
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("tender", tender);
      bidders.forEach((file) => {
        formData.append("bidders", file);
      });

      const res = await fetch("http://localhost:5000/process", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Upload failed");
      }
    } catch (err) {
      setError(err.message || "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  const tenderHint = tender
    ? tender.name
    : "PDF, DOCX, scanned image";
  const bidderHint = bidders.length
    ? `${bidders.length} file${bidders.length === 1 ? "" : "s"} selected`
    : "Multiple files accepted";
  const submitLabel = loading
    ? "Submitting..."
    : buttonError
      ? "Upload both files to continue"
      : "Submit for evaluation";

  return (
    <main className="layout-shell">
      <section className="info-panel" aria-labelledby="page-title">
        <div className="info-panel__top">
          <p className="eyebrow">CRPF · Procurement Division</p>
          <h1 id="page-title">
            Tender
            <br />
            Evaluation
            <br />
            System
          </h1>
          <p className="descriptor">
            Upload tender material and bidder submissions for structured internal
            evaluation.
          </p>
        </div>

        <div className="info-panel__bottom">
          <div className="stats-row">
            <div className="stat-block">
              <p className="stat-value">100%</p>
              <p className="stat-label">Validated document intake</p>
            </div>
            <div className="stat-block">
              <p className="stat-value">0 silent</p>
              <p className="stat-label">Submission failures ignored</p>
            </div>
          </div>
          <p className="footer-line">
            Secure government sandbox · No data retained
          </p>
        </div>
      </section>

      <section className="upload-panel" aria-label="Upload documents">
        <form className="upload-form" onSubmit={handleSubmit} noValidate>
          <p className="section-label">Upload documents</p>

          <div className="field-group">
            <div
              className={`upload-row${tender ? " upload-row--selected" : ""}`}
              onClick={() => openFileDialog(tenderInputRef)}
              onKeyDown={(event) => handleRowKeyDown(event, tenderInputRef)}
              role="button"
              tabIndex={0}
              aria-label="Select tender document"
            >
              <div className="upload-row__content">
                <div className="icon-box">
                  <UploadIcon />
                </div>
                <div className="upload-row__copy">
                  <span className="upload-row__title">Tender document</span>
                  <span className={`upload-row__hint${tender ? " upload-row__hint--selected" : ""}`}>
                    {tenderHint}
                  </span>
                </div>
              </div>
              <span className="upload-row__browse">Browse</span>
            </div>
            <input
              ref={tenderInputRef}
              className="sr-only"
              type="file"
              name="tender"
              onChange={handleTenderChange}
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
            />
          </div>

          <div className="field-group">
            <div
              className={`upload-row${bidders.length ? " upload-row--selected" : ""}`}
              onClick={() => openFileDialog(biddersInputRef)}
              onKeyDown={(event) => handleRowKeyDown(event, biddersInputRef)}
              role="button"
              tabIndex={0}
              aria-label="Select bidder submissions"
            >
              <div className="upload-row__content">
                <div className="icon-box">
                  <UploadIcon />
                </div>
                <div className="upload-row__copy">
                  <span className="upload-row__title">Bidder submissions</span>
                  <span
                    className={`upload-row__hint${bidders.length ? " upload-row__hint--selected" : ""}`}
                  >
                    {bidderHint}
                  </span>
                </div>
              </div>
              <span className="upload-row__browse">Browse</span>
            </div>
            <input
              ref={biddersInputRef}
              className="sr-only"
              type="file"
              name="bidders"
              multiple
              onChange={handleBiddersChange}
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
            />
            <BidderTags files={bidders} />
          </div>

          <button
            className={`submit-button${buttonError ? " submit-button--error" : ""}`}
            type="submit"
            disabled={loading}
          >
            {submitLabel}
          </button>

          {error && (
            <p className="status-message" role="alert">
              {error}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}

export default App;
