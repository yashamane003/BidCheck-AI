Services directory: high-level grouping for each runtime/service.

- `frontend/` — React/Vite app (JavaScript/TypeScript)
- `backend/` — Node.js API server
- `ai/` — Python services, model code, notebooks
- `extractionengine/` — Extraction orchestration, pipelines, workers
- `infra/` — docker-compose, k8s manifests, infra helpers

Purpose: Keep code separated by runtime and ownership, simplify CI/CD and debugging.
