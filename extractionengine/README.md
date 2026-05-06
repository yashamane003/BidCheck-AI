Orchestration and extraction pipelines.

- Worker code to run OCR, classification, and extraction
- Queueing and retry logic (e.g., RabbitMQ, Redis, Celery/RQ)
- Config for pipelines and S3/local storage

Notes: Keep idempotency and audit logging central to this service.
