---
name: deploy-smoke-test
description: >-
  Use this skill in Hour 3 before pitching or deploying. Validates environment
  variables, runs a production build, smoke-tests the primary flow and offline
  fallback, and prepares 1-click deployment for Vercel or Google Cloud Run.
---

# Deploy Smoke Test

Ensure the production build passes cleanly, secrets are safe, and the live deployment survives stage conditions.

## Steps

1. **Environment & Secret Hygiene Audit**
   - Compare `.env.example` against `.env.local` (if present) and verify all required runtime variables are accounted for without exposing server secrets in client bundles.
   - Check `.gitignore` to confirm `.env.local`, `node_modules`, and build artifacts are ignored.

2. **Production Build & Type Check**
   - Run strict type-checking and linting (e.g., `npx tsc --noEmit` / `npm run lint` or Python checks).
   - Run the production build (`npm run build` or container build) and fix any build-time errors.

3. **End-to-End & Fallback Smoke Test**
   - Start the production server locally and verify the primary user journey end-to-end.
   - Test **Demo Mode** (`?demo=1` / hidden toggle) and verify that simulated/offline fallback returns valid UI output with zero console errors or unhandled rejections.

4. **Deployment Readiness (Vercel / Google Cloud Run)**
   - **Vercel:** Confirm `vercel.json` (if needed), build command, and environment variable checklist; run `vercel --prod` or guide 1-click deploy.
   - **Google Cloud Run:** Confirm `Dockerfile` (listening on `$PORT`), `.dockerignore`, and `gcloud run deploy` command with env vars.
   - Update `docs/TASKS.md` and `docs/PITCH.md` with the verified live URL.
