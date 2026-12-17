#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="jurisnova-law-review"
REGION="asia-southeast1"
SERVICE_NAME="jurisnova-founder-backend"
SA_NAME="jurisnova-founder-backend"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
VERCEL_ORIGIN="${VERCEL_ORIGIN:-https://your-vercel-app.vercel.app}"

echo "==> 1. Creating dedicated least-privilege service account: ${SA_EMAIL}"
gcloud iam service-accounts create "${SA_NAME}" \
  --project="${PROJECT_ID}" \
  --display-name="JurisNova Founder Console Cloud Run Backend" || true

echo "==> 2. Granting minimum required IAM roles (NO Owner / NO Editor)"
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/datastore.user"

gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/firebaseauth.admin"

echo "==> 3. Enabling required APIs on ${PROJECT_ID}"
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  firestore.googleapis.com \
  identitytoolkit.googleapis.com \
  --project="${PROJECT_ID}"

echo "==> 4. Deploying Cloud Run service with dedicated service account identity"
gcloud run deploy "${SERVICE_NAME}" \
  --source="." \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --service-account="${SA_EMAIL}" \
  --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,FIREBASE_PROJECT_ID=${PROJECT_ID},ALLOWED_ORIGINS=${VERCEL_ORIGIN},FOUNDER_EMAIL=kunal2005singhh@gmail.com"

echo ""
echo "Deployment complete. Copy the Cloud Run Service URL above and set VITE_API_BASE_URL in Vercel."
