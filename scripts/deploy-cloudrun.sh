#!/usr/bin/env bash
set -euo pipefail

# Deploy the synthetic Chennai exercise to Cloud Run (disposable storage).
# Usage: GOOGLE_CLOUD_PROJECT=your-project-id ./scripts/deploy-cloudrun.sh
REGION="${GOOGLE_CLOUD_REGION:-asia-south1}"
SERVICE="${CLOUD_RUN_DEMO_SERVICE:-chaos-to-convoy-demo}"
PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "Set GOOGLE_CLOUD_PROJECT or configure a gcloud project." >&2
  exit 1
fi

echo "Deploying the synthetic Chennai exercise to ${PROJECT_ID}/${REGION}."
gcloud run deploy "${SERVICE}" \
  --source . \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --allow-unauthenticated \
  --max-instances 1 \
  --set-env-vars "CONVOY_DEMO_ONLY=1,CONVOY_DB_PATH=/tmp/convoy-demo.sqlite"
