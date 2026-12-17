# JurisNova Founder Console — Production Deployment & IAM Setup Guide

This application uses **Application Default Credentials (ADC)** and a **dedicated Google Cloud Run service account** (`jurisnova-founder-backend@jurisnova-law-review.iam.gserviceaccount.com`) with **only least-privilege IAM roles**:
- `roles/datastore.user` (Cloud Firestore server operations)
- `roles/firebaseauth.admin` (Firebase Authentication user governance & custom claims)

No static JSON private key files are created or stored, and the shared AI Studio preview service account was **not** granted IAM permissions.

---

## Remaining Manual Setup Steps (Required on Your Owned GCP Project)

### 1. Deploy Hardened Firestore Security Rules
```bash
firebase use jurisnova-law-review
firebase deploy --only firestore:rules,storage
```

### 2. Provision Your Dedicated Service Account & Deploy to Cloud Run
Run the provided least-privilege deployment script (or run its `gcloud` commands manually):
```bash
chmod +x deploy/iam-setup.sh
VERCEL_ORIGIN="https://your-vercel-domain.vercel.app" ./deploy/iam-setup.sh
```
Confirm the Cloud Run revision lists:
- Service Account: `jurisnova-founder-backend@jurisnova-law-review.iam.gserviceaccount.com`
- Environment Variables:
  - `FIREBASE_PROJECT_ID=jurisnova-law-review`
  - `FOUNDER_EMAIL=kunal2005singhh@gmail.com`
  - `ALLOWED_ORIGINS=https://your-vercel-domain.vercel.app`

### 3. Provision Exclusive Founder Custom Claims (Idempotent, No Duplicate Account)
1. Ensure `kunal2005singhh@gmail.com` exists in Firebase Authentication (sign up once on `/auth` if not already registered — never hardcode a password).
2. Authenticate locally with Google Cloud ADC (`gcloud auth application-default login` with your owner account or service account impersonation) and run:
```bash
FIREBASE_PROJECT_ID=jurisnova-law-review npm run provision:founder
```
This script:
- Looks up the existing UID for `kunal2005singhh@gmail.com`.
- Removes any accidental `founder: true` custom claim on any other UID.
- Marks `emailVerified: true` and sets `{ founder: true, role: 'founder', permissions: [...] }`.
- Records `admins/{uid}` and `userGovernance/{uid}` without touching `users/{uid}` workspace files or notes.
3. Sign out and sign back in (or click **Refresh ID Token Claims** at `/founder-console`) to load the updated JWT claims.

### 4. Connect Vercel Frontend to Cloud Run Backend
In your Vercel Project Settings → Environment Variables, set:
- `VITE_API_BASE_URL=https://<your-cloud-run-service-url>`

Redeploy Vercel so all `/api/founder/admin/*` calls from the frontend attach the Firebase ID token (`Authorization: Bearer <idToken>`) and target your Cloud Run service.
