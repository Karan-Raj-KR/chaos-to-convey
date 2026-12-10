#!/usr/bin/env bash
set -euo pipefail

# Deploy Chaos-to-Convoy to Cloud Run (--max-instances 1 shares /tmp SQLite across routes).
# Usage:
#   GOOGLE_CLOUD_PROJECT=your-project CONVOY_DEMO_ONLY=1 ./scripts/deploy-cloudrun.sh
REGION="${GOOGLE_CLOUD_REGION:-asia-south1}"
SERVICE="${CLOUD_RUN_DEMO_SERVICE:-chaos-to-convoy-demo}"
PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "Set GOOGLE_CLOUD_PROJECT or configure a gcloud project." >&2
  exit 1
fi

# Keep credentials out of process arguments. gcloud accepts JSON as a YAML mapping.
umask 077
env_file="$(mktemp "${TMPDIR:-/tmp}/convoy-deploy.XXXXXXXX")"
trap 'rm -f "$env_file"' EXIT
node --input-type=module - "$env_file" <<'NODE'
import { writeFileSync } from "node:fs";
const env = {
  CONVOY_DB_PATH: "/tmp/convoy.sqlite",
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
};
for (const name of ["GEMINI_API_KEY", "COORDINATOR_ACCESS_KEY", "COORDINATOR_SESSION_SECRET", "CONVOY_TRUSTED_IP_HEADER"]) {
  if (process.env[name]) env[name] = process.env[name];
}
if (process.env.CONVOY_DEMO_ONLY === "1") env.CONVOY_DEMO_ONLY = "1";
writeFileSync(process.argv[2], JSON.stringify(env), { mode: 0o600 });
NODE

echo "Deploying ${SERVICE} to ${PROJECT_ID}/${REGION}..."
gcloud run deploy "${SERVICE}" \
  --source . \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --allow-unauthenticated \
  --max-instances 1 \
  --env-vars-file "$env_file"
