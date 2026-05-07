# Async Extraction Implementation Guide

## Overview

The async extraction system allows admins to upload PDFs without waiting for the full extraction to complete. The extraction runs in the background using a Redis-backed job queue (Bull), providing real-time progress updates to the frontend.

## Architecture

```
Admin Upload PDF
    ↓
POST /api/tenders/extract (Frontend)
    ↓
Multer saves file to temp
    ↓
extractUploadedTenderDetails() queues job
    ↓ Returns jobId immediately
    ↓
Frontend receives { jobId, status: "processing" }
    ↓
Frontend starts polling /api/extractions/job/:jobId every 2 seconds
    ↓ (Meanwhile, in background...)
    ↓
Bull Queue processes job with extractionWorker
    ├─ Spawn Python subprocess
    ├─ Run OCR (0-70% progress)
    ├─ Run LLM (70-100% progress)
    ├─ Save results to DB
    └─ Clean up temp file
    ↓
When poll returns status: "completed", frontend shows preview
```

## Components

### Backend

#### 1. Queue (`backend/queues/extractionQueue.js`)
- Initializes Bull queue with Redis
- Provides methods:
  - `queueExtractionJob(jobId, filePath, pageCount)` - Add job to queue
  - `getExtractionJobStatus(jobId)` - Get job status and progress
  - `initExtractionQueue()` - Initialize queue event handlers

#### 2. Worker (`backend/workers/extractionWorker.js`)
- Processes extraction jobs
- Spawns Python subprocess
- Tracks progress (0-100%) during OCR + LLM phases
- Saves results to Supabase `extraction_results` table
- Cleans up temp files

#### 3. Controller (`backend/controllers/extractionController.js`)
- `extractUploadedTenderDetails()` - Queue extraction from uploaded file
- `getExtractionStatus()` - Check job status and progress
- `approveTenderDetails()` - Save approved extraction to tender

#### 4. Routes
- **POST** `/api/tenders/extract` - Upload and queue extraction
  - Returns: `{ jobId, extractionId, status: "processing", file: {...} }`
  
- **GET** `/api/extractions/job/:jobId` - Check job status
  - Returns: `{ status, progress, currentPage, pageCount, result, error }`
  
- **POST** `/api/tenders/:tenderId/approve-extraction` - Approve and save
  - Returns: `{ message, tender: {...} }`

### Frontend

#### Component: `TenderDraftExtractor.jsx`
- State:
  - `extracting` - Job in progress
  - `extractionProgress` - Progress 0-100%
  - `jobId` - Current job ID for polling
  - `extractedDetails` - Result when complete
  
- Functions:
  - `handleExtract()` - Submit PDF for extraction
  - `pollExtractionStatus()` - Check job status
  - Displays:
    - Progress bar during extraction
    - Status message ("OCR: Page 5/18", "Processing with AI...")
    - Preview when complete

## Configuration

### Environment Variables

```bash
# backend/.env
REDIS_URL=redis://localhost:6379
PORT=5001
PYTHON_CMD=python
# ... other variables
```

### Database Table Required

```sql
CREATE TABLE IF NOT EXISTS extraction_results (
  id SERIAL PRIMARY KEY,
  tender_id VARCHAR(255) UNIQUE NOT NULL,
  status VARCHAR(50), -- 'processing', 'completed', 'failed'
  extracted_details JSONB,
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## Timing

For a 6MB, 18-page PDF:

| Phase | Duration | Progress |
|-------|----------|----------|
| OCR (PyMuPDF + Tesseract) | ~15 seconds | 0% → 70% |
| LLM (Ollama) | ~30 seconds | 70% → 100% |
| **Total** | **~45 seconds** | (background) |
| **Admin sees UI response** | **<1 second** | (instant) |

Admin UI shows "Extraction in progress..." with live progress bar and page count.

## Setup Steps

### 1. Install Dependencies

Backend already has `bull` and `redis` installed. Verify:

```bash
cd backend
npm list bull redis
```

### 2. Start Redis

```bash
# macOS
brew services start redis

# Or run in terminal
redis-server
```

### 3. Start Backend

```bash
cd backend
npm run dev
```

Verify on http://localhost:5001/api/health

### 4. Test Extraction

```bash
# Upload and queue extraction
curl -X POST http://localhost:5001/api/tenders/extract \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -F "file=@path/to/tender.pdf"

# Response:
# {
#   "jobId": "extraction-temp-1234-abc",
#   "status": "processing",
#   "extractionId": "temp-1234-abc"
# }

# Poll for status
curl http://localhost:5001/api/extractions/job/extraction-temp-1234-abc \
  -H "Authorization: Bearer <JWT_TOKEN>"

# Response:
# {
#   "status": "processing",
#   "progress": 35,
#   "currentPage": 6,
#   "pageCount": 18
# }
```

## Monitoring

### Queue Status

```javascript
// In Node terminal
import { extractionQueue } from './backend/queues/extractionQueue.js';

const count = await extractionQueue.count();
const active = await extractionQueue.getActiveCount();
const completed = await extractionQueue.getCompletedCount();
const failed = await extractionQueue.getFailedCount();

console.log({ count, active, completed, failed });
```

### Job Details

```javascript
const job = await extractionQueue.getJob(jobId);
const state = await job.getState();
const progress = job.progress();
const logs = job.logs;
```

## Troubleshooting

### Redis Connection Error

```
Error: connect ECONNREFUSED 127.0.0.1:6379
```

**Solution**: Start Redis
```bash
redis-server
```

### Python Extraction Timeout

If extraction takes >5 minutes:
- Check if Ollama is running: `curl http://localhost:11434/api/tags`
- Check PDF size and page count
- Monitor CPU/memory usage
- Increase timeout in `workers/extractionWorker.js`

### Job Stuck in Processing

```javascript
// Check job state
const job = await extractionQueue.getJob(jobId);
const state = await job.getState();

// If stuck, remove job
await job.remove();
```

### Low Progress Updates

If frontend shows "0% for too long":
- Check `progressInterval` timing in `runPythonExtraction()`
- Verify `/api/extractions/job/:jobId` endpoint is called
- Check browser network tab for polling requests

## Future Enhancements

1. **Webhook notifications** - Notify frontend via WebSocket instead of polling
2. **Job history** - Keep extraction logs for debugging
3. **Retry logic** - Automatically retry failed jobs
4. **Caching** - Skip OCR for duplicate PDFs
5. **Streaming** - Return results as they're extracted, don't wait for LLM
6. **Batch extraction** - Process multiple PDFs in parallel

## Files Changed

- `backend/.env` - Added REDIS_URL
- `backend/queues/extractionQueue.js` - Enhanced with progress tracking
- `backend/workers/extractionWorker.js` - Improved progress estimation
- `backend/controllers/extractionController.js` - Already async
- `backend/routes/extractions.js` - Status endpoint routing
- `backend/routes/tenders.js` - Added extraction routes
- `backend/server.js` - Already initializes worker
- `frontend/src/components/TenderDraftExtractor.jsx` - Better progress messaging
