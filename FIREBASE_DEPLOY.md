# Deploying CHMSU-SRMS to Firebase Hosting + Cloud Firestore (Free Spark Plan)

This project is configured to run in **two modes** automatically:
- **Local Mode (`http://localhost:3000`)**: When `window.FIREBASE_CONFIG.apiKey` in `public/js/firebase-config.js` is empty, it uses the Node.js + Express + SQLite backend (`server.js`).
- **Firebase Spark Mode ($0 Cloud Hosting)**: Once you paste your Firebase Web App config into `public/js/firebase-config.js`, the frontend automatically connects directly to **Cloud Firestore**, seeds all 8 CHMSU offices, 23 categories, 12 personas, FAQs, sample tickets, and audit logs on first visit, and supports ticket submission, webcam document capture, tracking, triage, CSAT, analytics, and CSV/print reports without needing a paid backend server.

---

## Step 1: Create a Firebase Project (Spark Plan - $0)

1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/) and click **Add project**.
2. Name your project (e.g., `chmsu-srms-portal`) and keep it on the free **Spark Plan** (no credit card required).
3. In the left sidebar, go to **Build → Firestore Database → Create database**:
   - Choose a nearby region (e.g., `asia-southeast1` Singapore).
   - Start in **Test mode** (our `firestore.rules` file will manage access when you deploy).
4. Go to **Project Settings** (gear icon) → **Your apps** → click the **Web (`</>`)** icon to register a web app.
5. Copy the `firebaseConfig` object and paste the values into:
   - `public/js/firebase-config.js`

---

## Step 2: Deploy from Your Terminal

Run these commands inside `/Users/plastic09123/Documents/compliance`:

```bash
# 1. Log in to your Google / Firebase account
npx firebase-tools login

# 2. Link this folder to the Firebase project you created
npx firebase-tools use --add

# 3. Deploy Firestore rules + Firebase Hosting
npx firebase-tools deploy
```

After `deploy` finishes, Firebase will print your live public URL, e.g.:
`https://chmsu-srms-portal.web.app`

---

## Notes on the Spark Free Tier

- **Attachments & Webcam Scanner:** Images snapped with the built-in webcam scanner or uploaded from disk are automatically compressed in the browser and stored in Firestore's `ticket_attachments` collection (under Firestore's 1 MiB document limit), so Cloud Storage (Blaze plan) is not required. Non-image uploads (e.g. PDFs) must be under ~550 KB on the Spark tier.
- **Security Rules Reminder:** `firestore.rules` is currently open so the 1-click Demo Persona Switcher and public Reference+PIN tracker work immediately for defense/evaluation. Before production rollout with real student data (RA 10173), enable Firebase Authentication and lock down `firestore.rules`.
