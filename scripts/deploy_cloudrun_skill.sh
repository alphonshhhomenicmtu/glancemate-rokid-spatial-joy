#!/usr/bin/env bash
# Deploy GlanceMate to Cloud Run. Dry-run unless --deploy is passed.
# No API keys, private keys, or service-account JSON are read or printed.
# Pass your target GCP project via --project or GCP_PROJECT before --deploy.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT="${GCP_PROJECT:-your-gcp-project-id}"
REGION="${CLOUD_RUN_REGION:-us-central1}"
SERVICE="${CLOUD_RUN_SERVICE:-glancemate-skill}"
PORT="8080"
DO_DEPLOY=0

usage() {
  cat <<'EOF'
Usage: scripts/deploy_cloudrun_skill.sh [--deploy] [--project ID] [--region REGION] [--service NAME]

Default is a dry run. It prints the gcloud command and does not call Cloud Run.
--deploy builds from this directory and prints the live HTTPS skill URL:
  https://<service-host>/api/aiui/skill

The service listens on port 8080, scales to zero, and starts with
GLANCEMATE_OFFLINE_MOCK=true. Credentials are not passed into the service.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --deploy) DO_DEPLOY=1; shift ;;
    --project) PROJECT="${2:?--project needs a value}"; shift 2 ;;
    --region) REGION="${2:?--region needs a value}"; shift 2 ;;
    --service) SERVICE="${2:?--service needs a value}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
done

if [[ ! "$PROJECT" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]]; then
  echo "Refusing project id that does not look like a GCP project id." >&2
  exit 2
fi
if [[ ! "$REGION" =~ ^[a-z]+-[a-z]+[0-9]+$ ]]; then
  echo "Refusing region that does not look like a Cloud Run region." >&2
  exit 2
fi
if [[ ! "$SERVICE" =~ ^[a-z][a-z0-9-]{0,46}[a-z0-9]$ ]]; then
  echo "Refusing service name." >&2
  exit 2
fi

DEPLOY_CMD=(
  gcloud run deploy "$SERVICE"
  --project "$PROJECT"
  --region "$REGION"
  --source "$ROOT"
  --port "$PORT"
  --allow-unauthenticated
  --ingress all
  --min-instances 0
  --max-instances 2
  --cpu 1
  --memory 512Mi
  --concurrency 80
  --timeout 60
  --set-env-vars "GLANCEMATE_OFFLINE_MOCK=true,GLANCEMATE_HOST=0.0.0.0"
  --quiet
)

echo "project=$PROJECT"
echo "region=$REGION"
echo "service=$SERVICE"
echo "port=$PORT"
echo "offline_mock=true"
echo "command:"
printf '  %q' "${DEPLOY_CMD[@]}"
printf '\n'

if [[ "$DO_DEPLOY" -ne 1 ]]; then
  echo "dry-run: Cloud Run was not called. Re-run with --project <your-gcp-project-id> --deploy to publish and print the live /api/aiui/skill URL."
  exit 0
fi

if [[ "$PROJECT" == "your-gcp-project-id" ]]; then
  echo "Refusing --deploy with placeholder project id. Pass --project <your-gcp-project-id> or set GCP_PROJECT." >&2
  exit 2
fi

if ! command -v gcloud >/dev/null 2>&1; then
  echo "gcloud is not on PATH. Dry run is the only mode available here." >&2
  exit 1
fi

(
  cd "$ROOT"
  "${DEPLOY_CMD[@]}"
)

ORIGIN="$(
  gcloud run services describe "$SERVICE" \
    --project "$PROJECT" \
    --region "$REGION" \
    --format='value(status.url)'
)"
if [[ ! "$ORIGIN" =~ ^https://[a-z0-9.-]+$ ]]; then
  echo "Cloud Run did not return an https service URL." >&2
  exit 1
fi

SKILL_URL="${ORIGIN}/api/aiui/skill"
echo "service_origin=$ORIGIN"
echo "skill_url=$SKILL_URL"
echo "Paste into aiui_studio/app.js: const SKILL_ENDPOINT = \"${SKILL_URL}\";"
