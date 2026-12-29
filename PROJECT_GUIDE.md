# Botato-Ai project guide

Botato-Ai is a React workspace with Google sign-in, conversation history, an agent chat endpoint, and a file/artifact inspector. The browser application is served by Vite. An Express gateway handles browser API requests, then forwards authenticated chat and agent calls to separate services. Firebase verifies identity, MongoDB stores users and conversations, and Redis stores short lived browser sessions.

## Diagram index

Open each file in diagrams.net or the Draw.io editor in VS Code. All diagrams are editable and use a large canvas so service details and flow labels stay readable.

| File | Pages | Use it to understand |
| --- | --- | --- |
| [System architecture](architecture.drawio) | System overview | Browser, Vite proxy, gateway, auth, chat, agent, Firebase, MongoDB and Redis connections |
| [Frontend](frontend/frontend.drawio) | 01 Refresh; 02 Google login | Redux session restoration, popup sign-in, API proxying, workspace state and errors |
| [Backend](backend/backend.drawio) | 01 Create session; 02 Read session | Firebase token verification, user/session creation, cookie lookup and logout |

## System overview

```text
Browser (React + Redux)
    ├─ Firebase Auth: Google popup and persisted identity
    └─ Axios /api/* → Vite development proxy → Express gateway :8000
           ├─ /api/auth/* → Auth service :8001 → Firebase Admin, MongoDB, Redis
           ├─ /api/me      → Redis session lookup in the gateway
           ├─ /api/chat/*  → Chat service :8002 → MongoDB
           └─ /api/agent/* → Agent service :8003 → model providers + Chat service
```

During development Axios uses relative `/api/...` paths. Vite forwards those paths to `VITE_SERVER_URL` (normally the gateway at port 8000). This keeps browser requests on the frontend origin and avoids browser-side `localhost` resolution and cross-origin cookie issues. In a production build Axios uses `VITE_SERVER_URL` directly; the deployed gateway must allow the exact frontend origin and credentials.

## Start the project locally

Requirements: a supported Node.js version, npm, Docker (or a Redis instance), MongoDB, Firebase web and Admin credentials, and provider keys used by the agent service.

### Install packages

```bash
npm --prefix frontend ci
npm --prefix backend ci
npm --prefix backend/gateway ci
npm --prefix backend/services/auth ci
npm --prefix backend/services/chat ci
npm --prefix backend/services/agent ci
```

### Configure environment

Do not paste real secrets into source control or issue reports. The Firebase web API key is included in browser code at build time and must be restricted in Firebase/Google Cloud settings. The Admin service account and model provider keys are server-only.

| File | Required settings |
| --- | --- |
| `frontend/.env` | `VITE_SERVER_URL=http://localhost:8000`, `VITE_FIREBASE_API_KEY=<web-api-key>` |
| `backend/gateway/.env` | `PORT=8000`, `FRONTEND_URL=http://localhost:5173`, `Auth_SERVICE=http://localhost:8001`, `Chat_SERVICE=http://localhost:8002`, `Agent_SERVICE=http://localhost:8003`, `REDIS_URL=redis://localhost:6379` |
| `backend/services/auth/.env` | `PORT=8001`, `MONGO_URI=<auth-mongodb-uri>`, `REDIS_URL=redis://localhost:6379` |
| `backend/services/chat/.env` | `PORT=8002`, `MONGO_URI=<chat-mongodb-uri>` |
| `backend/services/agent/.env` | `PORT=8003`, `MONGO_URI=<agent-mongodb-uri>`, `CHAT_SERVICE=http://localhost:8002`, provider keys required by the configured models, `TAVILY_API_KEY=<key>` for live Search results, `AWS_REGION` and `AWS_BUCKET_NAME` plus AWS credentials or an IAM role for generated images, optional `POLLINATIONS_API_KEY=<key>` for authenticated image generation |
| `backend/services/auth/serviceAccountKey.json` | Firebase Admin service-account credentials for the same Firebase project used by the web client |

The Gateway's `FRONTEND_URL` must match the origin opened in the browser, including scheme and port. Firebase Authentication must have Google sign-in enabled and the browser hostname authorized. The checked-in frontend `.env` is local development configuration; never put private keys there.

### Start dependencies and services

Start Redis once. MongoDB may be local or hosted at each service's `MONGO_URI`.

```bash
docker compose -f backend/docker-compose.yml up -d redis
docker compose -f backend/docker-compose.yml exec redis redis-cli ping
```

The Redis check should print `PONG`. Run each process in its own terminal from the repository root:

```bash
cd backend/services/auth && npm run dev
cd backend/services/chat && npm run dev
cd backend/services/agent && npm run dev
cd backend/gateway && npm run dev
cd frontend && npm run dev
```

The auth, chat, and agent services connect to MongoDB during startup. Confirm their logs show successful DB connection. The gateway and auth service must share the same Redis URL/database. Vite's proxy reads `VITE_SERVER_URL`; restart Vite after changing that value. If Vite chooses a port other than 5173, update `FRONTEND_URL` and restart the gateway.

### Quick checks

```bash
curl -i http://localhost:8000/
curl -i http://localhost:8001/
curl -i http://localhost:8002/
curl -i http://localhost:8003/
curl -i http://localhost:5173/api/me
npm --prefix frontend run lint
npm --prefix frontend run build
```

The first five endpoints should respond. `/api/me` should return `401` without a session cookie; that proves the browser-facing request reached the gateway. Build and lint checks do not prove Firebase popup configuration or model-provider access.

## Frontend structure

| File or folder | Responsibility |
| --- | --- |
| `frontend/src/main.jsx` | Mounts React and wraps the app in Redux `Provider`. |
| `frontend/src/App.jsx` | Runs session restoration once at startup and dispatches the resulting user. |
| `frontend/src/pages/Home.jsx` | Owns workspace-level user actions, dialogs, notices, theme, draft and attachment state. |
| `frontend/src/workspace/` | Sidebar, chat composer, conversation history, inspector, artifact preview, project/library views and reusable UI. |
| `frontend/src/workspace/useConversation.js` | Loads conversation history/messages, creates conversations, sends agent requests, renames, aborts and updates UI state. |
| `frontend/src/feature/getCurrentUser.js` | Checks `/api/me`; if unavailable, waits for Firebase restore and creates a server session when Firebase still has a user. |
| `frontend/src/feature/getConversation.js` | Calls list, messages, rename and agent APIs. |
| `frontend/src/feature/getMessages.js` | Older standalone message helper; the active workspace uses the abortable `getMessages` export from `getConversation.js`. |
| `frontend/src/feature/createConversation.js` | Creates a chat conversation. |
| `frontend/src/feature/logout.js` | Calls `GET /api/auth/logout`. |
| `frontend/src/redux/userSlice.js` | Tracks `userdata`: `undefined` while restoring, `null` signed out, object signed in. |
| `frontend/src/redux/conversationSlice.js` | Holds the conversation list and selected conversation in Redux. Workspace chat currently maintains its active data in `useConversation`. |
| `frontend/utils/firebase.js` | Firebase web app, Google provider and Firebase Auth initialization. |
| `frontend/utils/axios.js` and `frontend/vite.config.js` | Credentialed Axios client and the development `/api` proxy to the gateway. |

After successful authentication the workspace is rendered. The conversation hook loads history. Users can create/select/rename conversations, send prompts, stop an in-flight request, attach small text/code files, and inspect generated artifacts. The UI includes local saved items and theme preferences. These features do not all use Redux; workspace state is primarily React state and `useConversation`.

## Authentication and session flow

### Sign-in

1. The sign-in dialog calls Firebase `signInWithPopup(auth, googleProvider)`.
2. The frontend gets an ID token using `firebaseUser.getIdToken()`.
3. Axios sends `POST /api/auth/login` with `{ token }`. In development this request passes through Vite to the gateway.
4. The gateway proxies `/api/auth/login` to the auth service's `/login` route.
5. Firebase Admin verifies the ID token. The verified UID becomes `firebaseId`; the request cannot choose another user's UID.
6. The auth service finds or creates a MongoDB user, generates a random UUID, and stores a JSON profile snapshot at `session:<UUID>` in Redis with a three-day expiry.
7. The service returns the user and sets the `sessionID` cookie. The UI dispatches `setUser(user)` only after the response contains a user.

If a step fails, the dialog shows a Firebase error code, HTTP status/server message, or a connection diagnostic. Closing the popup is quiet. The button unlocks after the request finishes.

### Refresh

1. `App.jsx` calls `getCurrentUser()`.
2. `GET /api/me` includes the session cookie. The gateway's `protect` middleware reads `session:<sessionID>` from Redis, parses the stored JSON and attaches it to `req.user`.
3. A valid record returns `{ user: req.user }` without a MongoDB request.
4. On failure, `getCurrentUser()` waits for Firebase's initial auth restore. If Firebase still has a user, it calls the same `createSession` helper to issue a fresh backend session. If Firebase has no user, it returns `null` and the sign-in dialog is available.

Redux's user state has three distinct values: `undefined` means restoration is pending, `null` means signed out, and an object means authenticated. Do not collapse `undefined` and `null` into a single loading check.

### Logout

The Settings dialog invokes the logout action. The frontend requests `GET /api/auth/logout`; the gateway forwards the cookie to the auth service. The auth service parses cookies, deletes the matching Redis key and clears the cookie. Once that succeeds, the frontend signs out of Firebase and dispatches `setUser(null)`. If server logout fails, Firebase and Redux are left signed in so a server session is not silently orphaned.

## Conversation and agent flow

### Conversation storage

The gateway protects `/api/chat/*` using the Redis session and forwards the user ID as the `x-user-id` header. The chat service uses that ID to scope conversation list, rename, and message reads. Conversation documents store `title` and `userId`. Message documents store `conversationId`, `role` (`user` or `assistant`), `content`, and timestamps.

| Browser API | Chat service behavior |
| --- | --- |
| `POST /api/chat/create-conversation` | Create a conversation for the authenticated user. |
| `GET /api/chat/get-conversation` | Return that user's conversations newest first. |
| `POST /api/chat/update-conversation` | Rename one of that user's conversations. |
| `GET /api/chat/get-messages/:conversationId` | Return ordered messages after checking conversation ownership. |
| `POST /api/chat/save-conversation` | Internal agent-service call that stores one user or assistant message after checking ownership. |

### Agent request

1. The frontend creates a conversation if needed, then posts `{ conversationId, prompt }` to `/api/agent/chat`.
2. The gateway validates the browser's Redis session and forwards `x-user-id` to the agent service.
3. The agent controller validates the prompt and Mongo ObjectId-shaped conversation ID. It saves the user message through the chat service.
4. A LangGraph workflow asks a router model to select `chat`, `search`, `coding`, `pdf`, `ppt`, or `image` and runs the matching node. Search results continue through the chat node.
5. The agent service saves the assistant response through the chat service and returns `{ conversationId, agent, ai_response }`.
6. The frontend renders the response and refreshes persisted messages if a request fails after a conversation exists.

Agent behavior depends on the configured providers and credentials. The Search agent requires `TAVILY_API_KEY`; without it, it gives the chat model an empty search context and the model is instructed not to invent current facts. Image generation uploads to the configured S3 bucket and returns a signed image URL. `POLLINATIONS_API_KEY` is optional; without it, the no-key classic image endpoint is used and may rate-limit repeated generations. The graph's agent nodes and model implementations are in `backend/services/agent/agents/`, `graph/`, and `config/`.

## HTTP reference

| Browser route | Gateway handling | Downstream |
| --- | --- | --- |
| `POST /api/auth/login` | Proxy, public | Auth `POST /login` |
| `GET /api/auth/logout` | Proxy, public | Auth `GET /logout` |
| `GET /api/me` | Redis session middleware + current-user controller | None |
| `/api/chat/*` | Redis session middleware + `x-user-id` forwarding | Chat service |
| `POST /api/agent/chat` | Redis session middleware + `x-user-id` forwarding | Agent service |

The agent service also calls the chat service's `POST /save-conversation` internally. The gateway's auth proxy preserves `/login` and `/logout` subpaths.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `Cannot reach Botato server` | Confirm the gateway is listening on 8000 and Vite's `/api` proxy target matches `VITE_SERVER_URL`. Restart Vite after env/config changes. |
| Google popup fails before any API request | Firebase web API configuration, Google provider enabled, authorized browser hostname, popup permissions and displayed Firebase error code. |
| Login POST returns 500 | Auth logs, Firebase Admin project match, token verification, MongoDB connectivity/required profile fields, then Redis connectivity. |
| Login returns 200 but `GET /api/me` returns 401 | Check `Set-Cookie`, browser cookie rejection, Vite/gateway proxying and whether gateway/auth point to the same Redis DB. |
| Conversation endpoints return 401 | Session cookie/session Redis lookup, then gateway `protect` middleware. |
| Conversation endpoints return 500 | Chat service logs and MongoDB connection; check the forwarded `x-user-id` and collection validation. |
| Agent request returns 502 | Agent logs, provider credentials/models, chat service availability, and conversation ownership. |
| Logout appears to do nothing | Inspect `/api/auth/logout`; the server must return success before Firebase and Redux are cleared. |
| Workspace is signed in but conversation list is empty | Check `GET /api/chat/get-conversation` and the chat service's MongoDB database. |

## Source map

| Area | Entry points |
| --- | --- |
| Frontend entry and state | `frontend/src/main.jsx`, `App.jsx`, `redux/store.js`, `redux/userSlice.js`, `redux/conversationSlice.js` |
| Sign-in/session/logout | `frontend/src/pages/Home.jsx`, `frontend/src/feature/getCurrentUser.js`, `frontend/src/feature/logout.js`, `frontend/utils/firebase.js` |
| Chat UI and state | `frontend/src/workspace/Chat.jsx`, `Sidebar.jsx`, `useConversation.js`, `frontend/src/feature/getConversation.js`, `createConversation.js` |
| Gateway | `backend/gateway/index.js`, `middleware/auth.middleware.js`, `utils/proxyWithHeaders.js` |
| Auth | `backend/services/auth/index.js`, `routes/auth.route.js`, `controllers/auth.controller.js`, `models/user.model.js` |
| Chat | `backend/services/chat/index.js`, `routes/chat.route.js`, `controllers/chat.controller.js`, `models/` |
| Agent | `backend/services/agent/index.js`, `routes/agent.route.js`, `controllers/agent.controller.js`, `graph/`, `agents/` |
| Shared Redis | `backend/shared/redis/redis.js`, `backend/docker-compose.yml` |

## Working limits

- The browser profile can be restored by Firebase even after a Redis session expires; a refresh may silently create another backend session.
- Login and refresh responses have different user shapes: login returns the MongoDB document (`_id`), while the Redis session snapshot uses `userId`. Consumers should account for both until the API response is normalized.
- Cookie options currently target local HTTP development (`secure: false`, `SameSite=Strict`). Production deployment needs HTTPS and reviewed cookie/origin settings.
- The frontend build/lint and route reachability do not validate a real Google account popup, Mongo data permissions, or every third-party model.
