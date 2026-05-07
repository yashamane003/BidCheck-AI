import net from "net";
import Queue from "bull";
import dotenv from "dotenv";

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";
const redisUrl = new URL(REDIS_URL);
const redisHost = redisUrl.hostname || process.env.REDIS_HOST || "127.0.0.1";
const redisPort = Number(redisUrl.port || process.env.REDIS_PORT || 6379);

function canConnectToRedis(host, port, timeoutMs = 300) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;

    const finish = (result) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

function createFallbackQueue() {
  const fakeJobs = new Map();

  return {
    isFallback: true,
    add: async (data) => {
      const jobId = data?.jobId || `job-${Date.now()}`;
      const job = {
        id: jobId,
        data,
        _progress: 0,
        progress(value) {
          if (typeof value === "number") {
            this._progress = value;
          }
          return this._progress;
        },
        getState: async () => (job.result ? "completed" : "waiting"),
        remove: async () => {
          fakeJobs.delete(jobId);
        },
        log: () => {},
        failedReason: null,
        returnvalue: null,
      };

      fakeJobs.set(jobId, job);
      return job;
    },
    getJob: async (jobId) => fakeJobs.get(jobId) || null,
    process: () => {},
    on: () => {},
    close: async () => {},
  };
}

const redisAvailable = await canConnectToRedis(redisHost, redisPort);

export const extractionQueue = redisAvailable
  ? new Queue("tender-extraction", REDIS_URL, {
      defaultJobOptions: {
        attempts: 2,
        backoff: {
          type: "exponential",
          delay: 2000,
        },
        removeOnComplete: {
          age: 3600,
        },
        removeOnFail: false,
      },
      settings: {
        maxStalledCount: 2,
        lockDuration: 30000,
        lockRenewTime: 15000,
      },
    })
  : createFallbackQueue();

export const isQueueAvailable = redisAvailable;

export async function queueExtractionJob(jobId, filePath, pageCount = 0) {
  const job = await extractionQueue.add(
    {
      jobId,
      filePath,
      pageCount,
      startedAt: new Date().toISOString(),
    },
    {
      jobId,
      priority: 1,
    }
  );

  return job;
}

export async function getExtractionJobStatus(jobId) {
  const job = await extractionQueue.getJob(jobId);

  if (!job) {
    return { status: "not_found", progress: 0 };
  }

  const state = await job.getState();
  const progress = typeof job.progress === "function" ? job.progress() : job._progress || 0;
  const data = job.data || {};
  const result = job.returnvalue;
  const failedReason = job.failedReason || null;

  return {
    status: state,
    progress: typeof progress === "number" ? progress : 0,
    pageCount: data.pageCount,
    currentPage: typeof progress === "number" && data.pageCount ? Math.ceil((progress / 100) * data.pageCount) : 0,
    result,
    error: failedReason,
    startedAt: data.startedAt,
  };
}

export async function removeExtractionJob(jobId) {
  const job = await extractionQueue.getJob(jobId);
  if (job) {
    await job.remove();
  }
}

export function initExtractionQueue() {
  if (!redisAvailable) {
    console.warn("[Extraction Queue] Redis is unavailable. Running in synchronous fallback mode.");
    return;
  }

  extractionQueue.on("active", (job) => {
    console.log(`[Extraction Queue] Job ${job.id} started - file: ${job.data.filePath}`);
  });

  extractionQueue.on("progress", (job, progress) => {
    console.log(`[Extraction Queue] Job ${job.id} progress: ${progress}%`);
  });

  extractionQueue.on("completed", (job) => {
    console.log(`[Extraction Queue] Job ${job.id} completed`);
  });

  extractionQueue.on("failed", (job, err) => {
    console.error(`[Extraction Queue] Job ${job.id} failed:`, err.message);
  });

  extractionQueue.on("error", (err) => {
    console.error("[Extraction Queue] Error:", err);
  });
}

export default extractionQueue;
