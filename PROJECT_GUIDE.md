# Botato-Ai project guide

Botato-Ai currently implements Google sign-in and session restoration. React displays a login card, Firebase identifies the user, and two Express processes create and read a session. **A successful login currently leaves the page empty.** `App.jsx` only renders `Home`, and `Home` returns `null` when a user exists. There is no signed-in dashboard or AI endpoint in this checkout.

## Quick revision

| Time | Open in diagrams.net | Question to answer |
| --- | --- | --- |
| 2 minutes | [System architecture](architecture.drawio) | Which service handles each request and where does the data live? |
| 3 minutes | [Frontend](frontend/frontend.drawio) · 01 Refresh, 02 Google login | When does the login card appear? What triggers a Google popup? |
| 3 minutes | [Backend](backend/backend.drawio) · 01 Create session, 02 Read session | How does a verified UID become a cookie and then a user? |
| 2 minutes | [Self-test](#self-test) | Can you explain a refresh with and without a cookie? |

Open the files with **File → Open From → Device** in diagrams.net or a draw.io editor in your IDE. Use the tabs at the bottom for the second pages. The boxes and connectors are editable.

**Remember the two paths**

- **Sign in** — Google popup → Firebase ID token → gateway → auth service → verify token → find or create MongoDB user → write Redis session → return cookie and user → update Redux.
- **Refresh** — Redux resets → gateway reads the cookie → Redis returns the user → update Redux. If this fails, the app waits for Firebase and can create a fresh session without opening a popup.

[Source map](#source-map) · [Login](#login-walkthrough) · [Refresh](#refresh-walkthrough) · [Data](#identity-and-storage) · [Routes](#http-reference) · [Setup](#run-locally) · [Debugging](#debug-a-refresh) · [Limitations](#unfinished-work) · [Glossary](#glossary)

## Source map

Read the files in this order to follow a refresh. For a button click, start at row 3.

| Step | Source | Responsibility |
| --- | --- | --- |
| 1 | [main.jsx](frontend/src/main.jsx) and [store.js](frontend/src/redux/store.js) | Mount React at `#root`. The Redux Provider exposes the store and registers the user reducer under `user`. |
| 2 | [App.jsx](frontend/src/App.jsx) | Start the session check on mount. Dispatch its result and ignore late results after unmount. |
| 3 | [Home.jsx](frontend/src/pages/Home.jsx) and [Home.css](frontend/src/pages/Home.css) | Read Redux, decide whether the login card appears, handle the Google button, spinner and errors. |
| 4 | [userSlice.js](frontend/src/redux/userSlice.js) | Define the initial value, `setUser` and `clearUser`. |
| 5 | [getCurrentUser.js](frontend/src/feature/getCurrentUser.js) | Restore a session or call the shared `createSession` helper. |
| 6 | [firebase.js](frontend/utils/firebase.js) and [axios.js](frontend/utils/axios.js) | Configure the Firebase web app, Google provider, gateway URL and credentialed requests. |
| 7 | [Gateway entry](backend/gateway/index.js) | Load configuration, parse cookies, apply CORS and split local requests from proxied requests. |
| 8 | [Session middleware](backend/gateway/middleware/auth.middleware.js) and [user controller](backend/gateway/controllers/user.controller.js) | Look up the cookie in Redis, set `req.user` and return it. |
| 9 | [Auth entry](backend/services/auth/index.js) and [routes](backend/services/auth/routes/auth.route.js) | Parse JSON, mount the router, listen for HTTP and connect to MongoDB. |
| 10 | [Auth controller](backend/services/auth/controllers/auth.controller.js) | Verify tokens, find or create users, issue sessions and attempt logout. |
| 11 | [Firebase Admin](backend/services/auth/config/firebase.js), [database](backend/services/auth/config/db.js) and [User model](backend/services/auth/models/user.model.js) | Initialize server credentials, connect Mongoose and define the persistent user schema. |
| 12 | [Redis client](backend/shared/redis/redis.js) and [Compose](backend/docker-compose.yml) | Each backend process creates its own ioredis client. Both must reach the same Redis database. |

## Login walkthrough

Follow **Frontend → 02 Google login** and **Backend → 01 Create session** together.

1. **Click.** When `userdata === null`, Home shows **Continue with Google**. Clicking it clears any old error and sets `isSigningIn` to true. This disables the button and shows the spinner.
2. **Identify the account.** `signInWithPopup(auth, googleProvider)` opens Google's account picker. Firebase returns a user. The app passes that user into `createSession`, which calls `getIdToken()`.
3. **Send proof.** Axios posts `{ token }` to `/api/auth/login` with a 15-second request timeout. The configured base URL points to the gateway. No Google password passes through the application.
4. **Forward.** Express removes the gateway mount prefix `/api/auth`. The proxy forwards `/login` to the auth service, preserving the query string. Its path resolver also maps the bare mounted root to `/login`.
5. **Verify.** The auth service parses JSON. Firebase Admin verifies the ID token and produces `decodedToken.uid`. The controller uses this UID as `firebaseId`, regardless of a caller-supplied ID.
6. **Find or create.** Mongoose searches by `firebaseId`. An existing user is reused. A new user gets the Firebase name, email and picture, with request fields as fallbacks. The current frontend sends only a token, so missing required claims can cause creation to fail.
7. **Write the session.** The controller generates a UUID and stores a JSON string under `session:<UUID>` in Redis with a three-day expiry. Each successful login creates a new key, including silent recovery.
8. **Return two results.** The browser receives a `Set-Cookie` header for `sessionID`. The JSON response contains a message and the MongoDB user. The frontend checks `data.user` and dispatches `setUser(user)`. A successful JSON response alone does not prove that the browser saved the cookie.
9. **Update the page.** Redux updates the selector, so Home hides the card. On failure, the button becomes available again. Closing the Google popup is quiet. Other interactive failures display an HTTP status or error code.

### Three things often called a popup

| What you see | Where it comes from | Trigger |
| --- | --- | --- |
| Welcome to BotatoAi card | React markup and fixed-position CSS | Redux holds `null` |
| Google account window | Firebase `signInWithPopup` | Explicit button click |
| No card and an empty page | Home returns `null` | Pending session check or a signed-in user |

## Refresh walkthrough

A reload rebuilds the JavaScript application. Redux starts over even when the browser still has the cookie. The initial value prevents a brief login card while the request is pending.

| `state.user.userdata` | Meaning | What Home renders |
| --- | --- | --- |
| `undefined` | Check in progress | Nothing |
| `null` | No recovered user, including a failed recovery | Login card |
| User object | Session restored or login succeeded | Nothing |

The important guard in Home is `if (userdata !== null) return null`. The first `null` is a state value. The second is React's instruction to render nothing. A truthiness check would combine pending and signed-out states.

### Path A — valid cookie

1. `App` calls `getCurrentUser()` inside `useEffect`. Axios sends `GET /api/me` with a 10-second timeout.
2. The gateway's cookie parser puts the cookie in `req.cookies.sessionID`. The `protect` middleware builds the Redis key, reads the value and parses the JSON.
3. On success it attaches the snapshot to `req.user` and calls `next()`. The controller responds with `{ user: req.user }`.
4. App dispatches that user. This path skips the auth service, MongoDB and Google sign-in. Reading the key leaves its expiry unchanged.

### Path B — no usable response

- A 401, another HTTP error, a network failure, a timeout or a response missing `data.user` leads to Firebase recovery. Failures other than 401 also produce a console warning.
- `auth.authStateReady()` waits for Firebase's initial identity check. With a saved Firebase user, the app calls the same `createSession` helper used by the button. It can issue a fresh cookie without another Google popup.
- Without a Firebase user the helper returns `null`. If restoration throws, App logs the failure and dispatches `null`. Both outcomes leave Google sign-in available.
- A three-day Redis expiry therefore does **not** guarantee that the user will see the login card after three days. Firebase may still restore the account.

**Worked example.** A returning user sees `GET /api/me → 401` followed by `POST /api/auth/login → 200`. Firebase recovered the identity and the server created another session. If the same pair repeats on every refresh, investigate the cookie and Redis lookup even if the card stays hidden.

## Identity and storage

| Value | Owner | Lifetime and purpose |
| --- | --- | --- |
| Firebase UID / `firebaseId` | Firebase and MongoDB | Stable account identifier used to find the user |
| Firebase ID token | Firebase client | Signed proof sent to the auth service when establishing a session |
| MongoDB `_id` | MongoDB | Persistent local user identifier |
| `sessionID` | Browser cookie | Random identifier used to locate one Redis session |
| `session:<UUID>` | Redis | Serialized profile snapshot, expiring after 259,200 seconds |
| `userdata` | Redux | In-memory rendering state for the current page load |

**MongoDB.** The User schema requires four strings. `firebaseId` and `email` have unique indexes. `name` and `avatar` are also required. Mongoose timestamps add `createdAt` and `updatedAt`. An existing profile is reused without a profile update.

**Redis.** For an illustrative cookie value of `example-id`, the key is `session:example-id`. The stored string decodes to the following object.

```json
{
  "userId": "example-mongo-id",
  "name": "Example User",
  "email": "user@example.com",
  "avatar": "https://example.com/avatar.png"
}
```

The write uses `JSON.stringify` and the read uses `JSON.parse`. A plain object coerced to `[object Object]` cannot be recovered as JSON. The snapshot can lag behind edits in MongoDB until a new session is created.

**Response shape matters.** Login returns the full MongoDB document with `_id` and `firebaseId`. Refresh returns the smaller object above with `userId`. If a component needs the local ID today, read `user?.userId ?? user?._id`. A consistent server response would remove that extra handling.

**Cookie.** The controller sets `httpOnly: true`, `sameSite: "strict"` and `secure: false`. The actual max age is 259,200,000 milliseconds, or three days, despite the one-day comment. Inspect the cookie in the browser's storage panel. JavaScript cannot read an HttpOnly cookie via `document.cookie`.

## HTTP reference

| Browser request | Handler | Expected result |
| --- | --- | --- |
| `GET :8000/` | Gateway root | Greeting confirming the process responds |
| `GET :8001/` | Auth root | Auth service greeting |
| `POST :8000/api/auth/login` | Auth `POST /login` | 200 with cookie, message and user. The current catch block returns 500 even for invalid tokens. |
| `GET :8000/api/me` | Gateway `protect` → user controller | 200 with snapshot, 401 for missing cookie, missing key or invalid JSON, 500 for unexpected errors |
| `GET :8000/api/auth/logout` | Auth `GET /logout` | Intended to delete the key and clear the cookie. Currently incomplete, as explained below. |

The gateway mounts `/api/me` with `app.use`. GET is the method used by the frontend. The handler is currently broader than a GET-only route.

## Run locally

Use a recent Node.js release compatible with the installed Vite version and JSON import attributes, npm, Docker Compose or an existing Redis instance, a MongoDB database and a Firebase project with Google sign-in enabled. The commands below start from the repository root.

### 1. Install the four packages

```bash
npm --prefix frontend ci
npm --prefix backend ci
npm --prefix backend/gateway ci
npm --prefix backend/services/auth ci
```

The backend root supplies `ioredis` to the shared module. The gateway and auth service have separate dependency trees and scripts.

### 2. Check local configuration

Use your own values for placeholders. Keep the spelling of `Auth_SERVICE` exactly as shown. The gateway and auth service import `dotenv/config` before the shared Redis client is initialized.

| File | Variables or contents |
| --- | --- |
| `frontend/.env` | `VITE_SERVER_URL=http://localhost:8000` and `VITE_FIREBASE_API_KEY=<web-api-key>` |
| `backend/gateway/.env` | `PORT=8000`, `FRONTEND_URL=http://localhost:5173`, `Auth_SERVICE=http://localhost:8001`, `REDIS_URL=redis://localhost:6379` |
| `backend/services/auth/.env` | `PORT=8001`, `MONGO_URI=<mongodb-connection-string>`, `REDIS_URL=redis://localhost:6379` |
| `backend/services/auth/serviceAccountKey.json` | Local Firebase Admin credential imported by the auth service |

The Firebase web configuration and Admin credential must refer to the same project. Check the authorized domain for Google sign-in. The web project settings are in `frontend/utils/firebase.js`. Values bundled through `VITE_` are browser-visible. This checkout tracks `frontend/.env`. Keep private credentials out of it. Backend environment files and the service account file are covered by [backend/.gitignore](backend/.gitignore).

### 3. Start dependencies and processes

Start MongoDB separately or use the database specified by `MONGO_URI`. The Compose file only starts Redis. Skip the first command if you already use another Redis instance.

```bash
docker compose -f backend/docker-compose.yml up -d redis
docker compose -f backend/docker-compose.yml exec redis redis-cli ping
```

Expect `PONG`. Run each development process in a separate terminal.

| Process | Command from the repository root | Check |
| --- | --- | --- |
| Auth | `cd backend/services/auth && npm run dev` | Look for MongoDB and Redis connection messages |
| Gateway | `cd backend/gateway && npm run dev` | Check port 8000 and Redis connectivity |
| Frontend | `cd frontend && npm run dev` | Open the exact origin allowed by `FRONTEND_URL` |

The gateway uses plain Node, so restart it after source changes. The auth service uses nodemon. Restart affected processes after changing environment variables. Check the actual Vite port if 5173 is busy.

### 4. Smoke checks

```bash
curl -i http://localhost:8000/
curl -i http://localhost:8001/
curl -i http://localhost:8000/api/me
npm --prefix frontend run lint
npm --prefix frontend run build
```

The first two requests should return greetings. The third sends no browser cookie and should return 401 even if you are signed in in your browser. These checks do not prove a working Google sign-in or a successful Redis round trip.

## Debug a refresh

Open browser developer tools, select **Network**, enable **Preserve log**, then filter for `me` and `login`. Inspect the request order before changing React code. Keep tokens, cookies and credentials out of screenshots and logs.

| Observation | What it means | Next check |
| --- | --- | --- |
| First visit, 401, login card | Normal when no identity is saved | Click Continue with Google |
| Login returns 200 but next GET says no session ID | Gateway received no usable cookie | Inspect Set-Cookie, browser rejection reasons, cookie path and the next request's cookies |
| GET says invalid session ID | A cookie arrived but Redis had no matching key | Compare both Redis URLs and database numbers. Check expiry and restarts. |
| GET says invalid session data | Redis contained malformed JSON | Check the writer and reader together. A new successful session writes fresh JSON. |
| GET returns 500 or times out | Gateway lookup failed or stalled | Check gateway logs and Redis connectivity. Look for a following silent login request. |
| GET returns 200 but a POST follows | The response may lack a usable user | Verify the response body and gateway URL. A Vite HTML page can return 200 too. |
| Login returns 500 | One catch block handles multiple failures | Inspect token verification, required profile fields, MongoDB connection and Redis writes in order |
| Browser reports CORS or connection refused | Origin mismatch or unreachable process | Compare the exact scheme, hostname and port. Use localhost consistently. Check both greetings. |
| Google sign-in fails before any POST | Failure happened before session creation | Check Firebase configuration, popup permissions and the displayed error code |
| GET returns a user and the page is blank | The current signed-in view renders nothing | Inspect Redux and Home's early return before debugging authentication |

### Repeatable manual checks

1. Use a fresh browser profile with no saved identity. Confirm that the login card appears after the session check and the Google window opens only on click.
2. Complete Google login. Confirm the login response contains a user, the cookie appears in storage and the card disappears.
3. Refresh twice. With a valid session, each load should use `GET /api/me` successfully without a new login POST or a flash of the card.
4. In a disposable test profile, remove just the app's session cookie while retaining Firebase sign-in. Refresh and look for 401 followed by silent login. Refresh again to verify the new cookie works.
5. In a signed-out test profile, close the Google window. Confirm the button is enabled again and no error is shown.

## Unfinished work

- **Logout.** The auth controller reads `req.cookies.sessionID`, but cookie parsing is installed only in the gateway. The proxy sends an HTTP request to a separate process. Its parsed JavaScript objects do not cross that boundary. The auth service can therefore throw before deleting the key. The UI has no logout button. A complete logout should invalidate the server session, clear the cookie, sign out of Firebase and clear Redux. Otherwise silent recovery may sign the user back in.
- **Signed-in content.** Add a signed-in screen when the application has one. Pending and authenticated states currently look identical.
- **Failures.** A failed recovery and a genuinely signed-out user both end at `null`. A visible card alone cannot identify the cause. The login controller also uses 500 for invalid tokens and returns raw error objects.
- **Consistency.** Normalize the login and refresh responses. Decide how to refresh cached profile data and whether multiple active sessions per user are intentional.
- **Deployment.** The cookie and origin settings describe local HTTP development. Review HTTPS, secure cookies, cross-site behavior and credential storage before deploying.
- **Tests.** The repository has no automated end-to-end login suite. Use the checks above when changing session behavior.

## Glossary

| Term | Example in Botato-Ai |
| --- | --- |
| React component | Home turns Redux state into a login card or empty output. |
| Hook | `useEffect` starts asynchronous work. `useSelector` subscribes to state. `useState` stores button feedback. |
| Redux action and reducer | Dispatching `setUser(user)` asks the slice reducer to update `userdata`. |
| Vite | Serves the React app locally and bundles browser code for production. |
| Node.js and Express | Node runs each backend process. Express matches requests to middleware and controllers. |
| Middleware | A function that answers a request or calls `next()` to continue. Order determines whether cookies and bodies are available. |
| CORS | The frontend and gateway use different ports, hence different origins. The gateway allows the configured frontend origin and credentials. Browser cookie rules still apply. |
| Reverse proxy | The gateway accepts a public route and forwards it to an internal service with a shorter path. |
| JWT | The Firebase ID token carries signed claims. The backend verifies it before using the UID. The session cookie contains a separate UUID. |
| ODM | Mongoose maps JavaScript objects to MongoDB documents and applies schema validation. |
| TTL | Time to live. Redis removes the session key when its expiration is reached. |
| Async / await | A function can wait for a request without blocking the whole process. A rejection reaches the surrounding catch block. |
| ES modules | The packages use import and export. Configuration must load before modules that construct clients at import time. |

## Self-test

Cover the answer column and trace the relevant diagram from memory.

| Question | Short answer |
| --- | --- |
| Why can a reload hide the card before the server responds? | Redux starts at undefined. Only null shows the card. |
| What proves the identity during login? | Firebase Admin verifies the ID token and reads the UID. |
| Why can a returning user skip MongoDB? | The gateway can read the profile snapshot from Redis. |
| What survives a Redux reset? | A valid browser cookie, its server-side session, the database record and possibly Firebase's persisted identity. |
| Why could a 401 be followed by a successful login without clicking? | Firebase restored a saved account and createSession exchanged its token for a new session. |
| Why might a profile component lose its ID on refresh? | Login supplies _id and the session snapshot supplies userId. |
| Why does clearUser alone fail to log someone out permanently? | It only resets Redux. The cookie and Firebase identity can restore the user. |
| Which files do you compare if Redis contains invalid JSON? | The auth controller's write and the gateway middleware's read. |
| What is the first thing to inspect if the card reappears? | The GET /api/me response and any following POST /api/auth/login. |

## Keeping the guide current

When changing a route, update the HTTP table and both sides of the corresponding diagram. When changing a stored field, compare the login response, Redis writer, middleware and Redux consumers. Recheck the manual scenarios and keep proposed features separate from working behavior.
