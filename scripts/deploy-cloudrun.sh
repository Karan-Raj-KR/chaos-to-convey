#!/usr/bin/env bash
set -euo pipefail

# Deploy Chaos-to-Convoy to Cloud Run (--max-instances 1 shares /tmp SQLite across routes).
# Usage:
#   GOOGLE_CLOUD_PROJECT=karan-ai-harness GEMINI_API_KEY=... COORDINATOR_ACCESS_KEY=... ./scripts/deploy-cloudrun.sh
REGION="${GOOGLE_CLOUD_REGION:-asia-south1}"
SERVICE="${CLOUD_RUN_DEMO_SERVICE:-chaos-to-convoy-demo}"
PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "Set GOOGLE_CLOUD_PROJECT or configure a gcloud project." >&2
  exit 1
fi

ENV_VARS="CONVOY_DB_PATH=/tmp/convoy.sqlite,GEMINI_MODEL=${GEMINI_MODEL:-gemini-3.5-flash-lite}"
if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  ENV_VARS="${ENV_VARS},GEMINI_API_KEY=${GEMINI_API_KEY}"
fi
if [[ -n "${COORDINATOR_ACCESS_KEY:-}" ]]; then
  ENV_VARS="${ENV_VARS},COORDINATOR_ACCESS_KEY=${COORDINATOR_ACCESS_KEY}"
fi
if [[ "${CONVOY_DEMO_ONLY:-0}" == "1" ]]; then
  ENV_VARS="${ENV_VARS},CONVOY_DEMO_ONLY=1"
fi

echo "Deploying ${SERVICE} to ${PROJECT_ID}/${REGION}..."
gcloud run deploy "${SERVICE}" \
  --source . \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --allow-unauthenticated \
  --max-instances 1 \
  --set-env-vars "${ENV_VARS}"
