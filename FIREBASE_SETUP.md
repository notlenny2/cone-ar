# Cone-ar — Firebase setup (one-time)

You only need to do this once. After that the app just works on every device.

## 1. Create the Firebase project

1. Go to https://console.firebase.google.com/
2. Click **Add project**
3. Name it `cone-ar` (or whatever you like)
4. Skip Google Analytics (we don't need it)
5. Wait for it to create

## 2. Add a web app

1. On the project home, click the **`</>` Web** icon
2. Nickname it `cone-ar-web`
3. Skip Firebase Hosting (we deploy on Vercel)
4. Copy the `firebaseConfig` block it shows you

## 3. Paste the config into the project

Open `.env.local.example`, save it as `.env.local`, fill in each value from the config block:

```
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSy...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=cone-ar.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=cone-ar
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=cone-ar.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=1:...
```

## 4. Enable Anonymous sign-in

1. Firebase console → **Build → Authentication**
2. Click **Get started**
3. Under **Sign-in method**, click **Anonymous**, toggle **Enable**, save
4. (Later, for driver accounts) Also enable **Email link (passwordless sign-in)**

## 5. Create Firestore

1. Firebase console → **Build → Firestore Database**
2. Click **Create database**
3. Pick a region close to your users (e.g. `us-east1`)
4. Start in **production mode** (we have rules — don't use test mode)
5. After it's created, go to the **Rules** tab and paste the contents of `firestore.rules` from this repo. Click **Publish**.

## 6. Restart the dev server

```bash
npm run dev
```

You should see a sign-in happen silently (anonymous). Open the app on two phones in the same WiFi network and tap "I HEAR IT" on one — it should appear on the other within a couple seconds.

## Optional: Firestore TTL for auto-deletion

Reports already have an `expiresAt` field. To have Firestore auto-delete expired docs:

1. Firebase console → Firestore → **TTL** tab
2. Add a TTL policy on collection `reports` with field `expiresAt`

That's it. Without TTL the docs just sit there but the app filters them out, so this is a "nice to have."
