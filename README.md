# JeevanSetu — working scaffold

A runnable starting implementation of the "Build with भारत 2.0" JeevanSetu pitch:
a control-room-tracked, accessibility-first ambulance aggregator.

```
jeevansetu/
├── backend/      Express.js API + Socket.IO (auth, SOS, dispatch, hospitals, coverage)
├── ai-service/   Flask microservice — triage engine (kept separate from Node, per the deck)
└── frontend/     React (Vite) app — patient, dispatcher, hospital views
```

Database: **MongoDB Atlas** (no local Mongo needed).
Auth: **Google OAuth (Sign in with Google) + your own JWT** issued after Google verifies the user.

---

## 1. What's already wired up

- Google OAuth → the frontend gets a Google ID token, sends it to the backend, which verifies
  it server-side and issues an access JWT (in the response) + a refresh JWT (httpOnly cookie).
- Role-based access: `patient`, `caregiver`, `driver`, `hospital`, `dispatcher`, `operator`, `admin`.
- SOS flow: coverage check → optional call to the Flask triage service → geospatial match →
  dispatch → Socket.IO live updates to patient, dispatcher, and hospital rooms.
- MongoDB models for Users, Operators, Ambulances, Trips, Hospitals, Coverage Zones, Waitlist.
- A public Coverage Promise map + "Get notified" waitlist (no login required).
- A demo seed script so you have data to look at immediately.

## 2. Where YOU need to add your own keys/services

| What | File | Notes |
|---|---|---|
| MongoDB Atlas connection string | `backend/.env` → `MONGODB_URI` | Atlas → Database → Connect → Drivers |
| JWT secrets | `backend/.env` → `JWT_SECRET`, `JWT_REFRESH_SECRET` | any long random string, e.g. `openssl rand -base64 48` |
| Google OAuth client | `backend/.env` → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` **and** `frontend/.env` → `VITE_GOOGLE_CLIENT_ID` | Google Cloud Console → APIs & Services → Credentials → OAuth Client ID (type: Web). Same client ID goes in both files. Add `http://localhost:5173` as an authorized JavaScript origin. |
| AI service URL | `backend/.env` → `AI_SERVICE_URL` | defaults to `http://localhost:8000`, only change if you deploy Flask elsewhere |
| Maps (optional upgrade) | `frontend/.env` → `VITE_MAPS_API_KEY` | the shipped fleet/coverage panels are self-contained SVG/CSS so the app works with zero map key; swap in Google Maps JS API or MapMyIndia later (see comments in `DispatcherDashboard.jsx` and `TripTrack.jsx`) |
| SMS/IVR gateway (JSOS fallback) | `backend/.env` → `SMS_PROVIDER_API_KEY`, etc. | Exotel / Gupshup — not called by any code yet, it's a stub for the fallback cascade in the deck |
| Payments (optional) | `backend/.env` → `RAZORPAY_KEY_ID/SECRET` | for the B2C transparent trip fee, not wired to any route yet |

Every `.env.example` file has inline `👉 ADD YOUR OWN` comments marking exactly these spots.

## 3. Run it locally

### a) MongoDB Atlas
1. Create a free cluster at https://cloud.mongodb.com
2. Create a database user + allow your IP (or `0.0.0.0/0` for dev)
3. Copy the connection string into `backend/.env` as `MONGODB_URI`

### b) Google OAuth
1. https://console.cloud.google.com/apis/credentials → Create Credentials → OAuth client ID → Web application
2. Authorized JavaScript origin: `http://localhost:5173`
3. Authorized redirect URI: not required for this flow (we use Google Identity Services' token flow, not the redirect flow)
4. Copy the Client ID into **both** `backend/.env` (`GOOGLE_CLIENT_ID`) and `frontend/.env` (`VITE_GOOGLE_CLIENT_ID`). Copy the Client Secret into `backend/.env` (`GOOGLE_CLIENT_SECRET`) — it isn't currently used by the ID-token flow but is good to have for future server-side flows.

### c) Backend
```bash
cd backend
cp .env.example .env   # then fill in the values above
npm install
npm run seed            # optional: creates demo operator/ambulances/hospital/coverage zones
npm run dev              # http://localhost:5000
```

### d) AI/ML service (Flask, separate process)
```bash
cd ai-service
cp .env.example .env
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python app.py            # http://localhost:8000
```
The triage logic lives in `classify_symptoms()` in `app.py` — it's currently a transparent
rule-based keyword matcher (urgency tier + suggested equipment + BLS/ALS tier). Replace it with
a trained model or a hosted LLM call once you have labeled data; the Express backend only talks
to it over HTTP (`POST /triage`), so nothing else needs to change.

### e) Frontend
```bash
cd frontend
cp .env.example .env    # then fill in VITE_GOOGLE_CLIENT_ID at minimum
npm install
npm run dev              # http://localhost:5173
```

## 4. Trying the full flow

1. Open `http://localhost:5173`, sign in with Google as role **patient**.
2. Go to **Request an ambulance**, allow location, pick some symptoms, send SOS.
   - If you ran the seed script and your browser location is anywhere near Patna
     (25.59°N, 85.14°E), you'll land in the "live" coverage zone and get matched
     to one of the two seeded ambulances.
   - Anywhere else, you'll see the "coming soon" waitlist message — that's the
     Coverage Promise behaving as designed, not a bug.
3. Open a second browser/incognito window, sign in as role **dispatcher**, go to
   **Dispatcher console** to see the live fleet and the trip you just created.
4. Push a GPS ping to see live tracking:
   ```bash
   curl -X POST http://localhost:5000/api/dispatch/ambulance/<ambulanceId>/location \
     -H "Authorization: Bearer <dispatcher_or_driver_JWT>" \
     -H "Content-Type: application/json" \
     -d '{"lng":85.14,"lat":25.60,"heading":90,"status":"en_route"}'
   ```
   The patient's trip page and the dispatcher map update over Socket.IO in real time.

## 5. What's intentionally left as a next step

- Driver app screens (the backend route `POST /dispatch/ambulance/:id/location` is ready for it).
- Admin UI for verifying operators/ambulances (AIS-125 / Form 22-A) — currently API-only.
- Real map provider integration (Google Maps / MapMyIndia) — the panels are built so swapping
  them in is a component-level change, not a data-model change.
- SMS/IVR gateway wiring for the "JSOS" fallback channel.
- Payments (Razorpay) for the B2C trip fee.

These are stubbed with clear comments (`👉 ADD YOUR OWN`) rather than guessed at, since they
depend on accounts/credentials only you can provide.
