# Rooma

A responsive rental marketplace for discovering flats and rooms, saving favorites, publishing a listing, and contacting a host.

## Run locally

1. Install Node.js 20.9 or newer and run `npm install`.
2. Fill in `.env` with your own service credentials.
3. Configure MongoDB and Firebase as described below, then run `npm run dev`.

The home page includes sample listings when the database is not configured or has no listings. Publishing and sending email inquiries require their corresponding services.

## Configure integrations

- **MongoDB:** Create a database and set `MONGODB_URI`. The app creates and reads a `properties` collection in `MONGODB_DB` (defaults to `rooma`).
- **Firebase Auth:** Create a Firebase web app, enable Email/Password and Google sign-in providers in Authentication, and copy its web configuration into the `NEXT_PUBLIC_FIREBASE_*` variables. Google sign-in creates a Firebase account automatically the first time someone uses it. Add your local and production app domains under Authentication > Settings > Authorized domains.
- **Vercel:** Add the Firebase web config variables (`NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID`) in Project Settings > Environment Variables for the environments you deploy, then redeploy. The legacy `VITE_FIREBASE_*` names are also accepted. Production builds use `VERCEL_PROJECT_PRODUCTION_URL` as a same-origin Firebase auth proxy, forwarding `/__/auth/*` to the original Firebase auth domain. If that is not the public production hostname, set `NEXT_PUBLIC_FIREBASE_AUTH_PROXY_DOMAIN` to the app hostname (without `https://`). Add the app hostname to Firebase Authentication > Settings > Authorized domains and add `https://<app-hostname>/__/auth/handler` to the Google OAuth client's authorized redirect URIs. Keep `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` set to the Firebase web app's original auth domain. Local `.env` values are not automatically available on Vercel.
- **Listing authorization:** Add a Firebase service account's project ID, client email, and private key to `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. The API verifies Firebase ID tokens before accepting listings.
- **Listing photos:** Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Signed-in users can upload JPEG, PNG, or WebP images up to 5 MB.
- **Email inquiries:** Add a Resend API key, a verified sender in `EMAIL_FROM`, and the destination inbox in `CONTACT_EMAIL`. The contact endpoint sends each inquiry through Resend.

Add `amenities` as comma-separated values. `.env` is gitignored; do not commit credentials. Rotate any credentials shared in chat before using them.

## Checks

- `npm run typecheck`
- `npm run build`
