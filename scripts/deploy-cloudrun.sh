#!/usr/bin/env bash
set -euo pipefail

# Deploy Chaos-to-Convoy to Google Cloud Run.
# Usage:
#   GOOGLE_CLOUD_PROJECT=your-project-id \
#   GEMINI_API_KEY=... \
#   COORDINATOR_ACCESS_KEY=... \
#   ./scripts/deploy-cloudrun.sh

REGION="${GOOGLE_CLOUD_REGION:-asia-south1}"
SERVICE="${CLOUD_RUN_SERVICE:-chaos-to-convoy}"
PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "Error: Set GOOGLE_CLOUD_PROJECT or run 'gcloud config set project <PROJECT_ID>'." >&2
  exit 1
fi

if [[ -z "${COORDINATOR_ACCESS_KEY:-}" ]]; then
  echo "Error: Set COORDINATOR_ACCESS_KEY before deploying." >&2
  exit 1
fi

ENV_VARS="GEMINI_MODEL=${GEMINI_MODEL:-gemini-3.5-flash-lite},COORDINATOR_ACCESS_KEY=${COORDINATOR_ACCESS_KEY},CONVOY_DB_PATH=/tmp/convoy.sqlite"
if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  ENV_VARS="${ENV_VARS},GEMINI_API_KEY=${GEMINI_API_KEY}"
fi

echo "Deploying ${SERVICE} to Google Cloud Run (${PROJECT_ID} / ${REGION})..."
gcloud run deploy "${SERVICE}" \
  --source . \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --allow-unauthenticated \
  --max-instances 1 \
  --set-env-vars "${ENV_VARS}"
