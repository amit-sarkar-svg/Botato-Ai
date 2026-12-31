# Botato AI: project guide

This guide describes the checked-in application and its local development setup. Values such as service URLs and credentials belong in local `.env` files, not in source control.

## Repository map

| Path | Responsibility |
| --- | --- |
| `frontend/` | React/Vite workspace, Firebase browser sign-in, chat UI, conversation history, inspector, artifact previews, website studio |
| `backend/gateway/` | Browser-facing Express API, CORS, cookie parsing, Redis session protection, downstream proxies |
| `backend/services/auth/` | Firebase Admin token verification, user profiles, session creation/logout, guarded internal credit application |
| `backend/services/chat/` | Conversation and message persistence in MongoDB, owner checks, artifact/message normalization |
| `backend/services/agent/` | LangGraph routing and chat/search/code/PDF/PPT/image agent implementations |
| `backend/services/billing/` | Plan catalog, Razorpay orders and verification, payment history, paid credit fulfillment |
| `backend/shared/redis/` | Shared ioredis client used by auth/gateway and agent memory |
| `backend/docker-compose.yml` | Local Redis container |
| `README.md` | Project introduction, short setup, and browser API overview |

## Architecture diagrams

Open these editable files in diagrams.net or the Draw.io editor in VS Code:

| Diagram | Pages | Contents |
| --- | --- | --- |
| [System architecture](architecture.drawio) | System overview | Browser/Vite/gateway, auth, chat, agent, billing, Redis, MongoDB, Firebase, model providers, and Razorpay |
| [Backend flows](backend/backend.drawio) | Create session; read session; billing flow | Authentication lifecycle, gateway session checks, logout, Razorpay verification and credit fulfillment |
| [Frontend flows](frontend/frontend.drawio) | Refresh; Google login; credit top-up | Session restoration, popup sign-in, workspace entry, and Razorpay credit purchase |

The frontend includes a bottom-left credit top-up action. The backend billing service owns plan pricing and payment verification; the browser never grants credits directly.

## Runtime architecture

```text
Browser (React + Redux + Firebase Auth)
  └─ /api/* → Vite proxy (development) → Express gateway :8000
      ├─ /api/auth/*      → Auth :8001 → Firebase Admin, MongoDB, Redis
      ├─ /api/me          → Gateway Redis session lookup
      ├─ /api/chat/*      → Chat :8002 → MongoDB
      ├─ /api/agent/*     → Agent :8003 → Chat, Redis memory, model/search/S3 providers
      └─ /api/billing/*   → Billing :8004 → Razorpay, MongoDB, Auth internal payment route
```

MongoDB can be one server with separate service databases or collections; each service reads its own `MONGO_URI`. Redis is shared by gateway and auth for browser sessions and by agent for short-lived conversation memory. Agent-to-chat and billing-to-auth requests use service URLs from their local environment.

In development, browser requests use relative `/api` paths and Vite forwards them to `VITE_SERVER_URL`. In a production build, Axios uses `VITE_SERVER_URL` directly. Set gateway `FRONTEND_URL` to the browser origin exactly, including scheme and port, and configure the deployed gateway to allow credentials.

## Requirements

- Node.js and npm compatible with the installed Vite/React toolchain.
- MongoDB reachable from auth, chat, agent, and billing.
- Redis; the included Compose file starts Redis for local development.
- A Firebase project with Google sign-in enabled, a browser app config, and an Admin service account for the same project.
- Groq and OpenRouter credentials for configured chat/coding models; Tavily for live search.
- AWS S3 access and a bucket for durable generated artifacts. Some image generation can return a temporary provider URL when S3 is unavailable and the no-key provider is in use.
- Razorpay test/live API keys for paid billing orders.

Features that do not need a configured external provider can still be explored without all provider credentials. The service will report provider errors when a requested agent requires missing credentials.

## Install packages

Run from the repository root:

```bash
npm --prefix frontend ci
npm --prefix backend ci
npm --prefix backend/gateway ci
npm --prefix backend/services/auth ci
npm --prefix backend/services/chat ci
npm --prefix backend/services/agent ci
npm --prefix backend/services/billing ci
```

Each backend service has its own package manifest and lockfile. The shared Redis client imports ioredis from `backend/package.json`.

## Environment configuration

Create ignored `.env` files in the locations below. `.env`, `.env.*`, and Firebase Admin service-account JSON are excluded from Git. Use placeholder values in documentation and never commit provider secrets.

| File | Required or useful values |
| --- | --- |
| `frontend/.env` | `VITE_SERVER_URL=http://localhost:8000`; `VITE_FIREBASE_API_KEY=<browser-app-api-key>` |
| `backend/gateway/.env` | `PORT=8000`; `FRONTEND_URL=http://localhost:5173`; `Auth_SERVICE=http://localhost:8001`; `Chat_SERVICE=http://localhost:8002`; `Agent_SERVICE=http://localhost:8003`; `Billing_SERVICE=http://localhost:8004`; `REDIS_URL=redis://localhost:6379` |
| `backend/services/auth/.env` | `PORT=8001`; `MONGO_URI=<auth-database-uri>`; `REDIS_URL=redis://localhost:6379`; `INTERNAL_SERVICE_SECRET=<long-random-shared-secret>` |
| `backend/services/auth/serviceAccountKey.json` | Firebase Admin service account for the same Firebase project as the browser app; ignored by Git |
| `backend/services/chat/.env` | `PORT=8002`; `MONGO_URI=<chat-database-uri>` |
| `backend/services/agent/.env` | `PORT=8003`; `MONGO_URI=<agent-database-uri>`; `REDIS_URL=redis://localhost:6379`; `CHAT_SERVICE=http://localhost:8002`; `AUTH_SERVICE=http://localhost:8001`; `INTERNAL_SERVICE_SECRET=<same-secret-as-auth-and-billing>`; `GROQ_API_KEY`; `OPENROUTER_API_KEY`; `GOOGLE_API_KEY` for Gemini image analysis and embeddings; `PINECONE_API_KEY`; `PINECONE_ENDPOINT=<index-host-url>`; optional `PINECONE_INDEX_NAME`; `TAVILY_API_KEY`; `AWS_REGION`; `AWS_BUCKET_NAME`; AWS credentials or an instance/task role; optional `POLLINATIONS_API_KEY` |
| `backend/services/billing/.env` | `PORT=8004`; `MONGO_URI=<billing-database-uri>`; `RAZORPAY_KEY_ID`; `RAZORPAY_KEY_SECRET`; `AUTH_SERVICE=http://localhost:8001`; the same `INTERNAL_SERVICE_SECRET` value as auth |

Billing and the agent service also accept `AUTH_SERVICE_URL` or `Auth_SERVICE` as the auth-service URL variable. `AUTH_SERVICE` is used in the service setup above. The auth, agent, and billing `INTERNAL_SERVICE_SECRET` values must match. Generate a unique high-entropy value and keep it private. Without it, the agent rejects requests before running a model and billing cannot finish credit fulfillment.

The Firebase Admin credential file must not be exposed to the frontend. The browser Firebase API key is public client configuration, but it should be restricted by Firebase/Google Cloud to the intended origins and APIs.

## Start local services

Start Redis and confirm it responds:

```bash
docker compose -f backend/docker-compose.yml up -d redis
docker compose -f backend/docker-compose.yml exec redis redis-cli ping
```

The Redis check should print `PONG`. Run each process in a separate terminal from the repository root:

```bash
cd backend/services/auth && npm run dev
cd backend/services/chat && npm run dev
cd backend/services/agent && npm run dev
cd backend/services/billing && npm run dev
cd backend/gateway && npm run dev
cd frontend && npm run dev
```

Set explicit `PORT` values in the service `.env` files. Several service entry points have fallback values that overlap; the table above assigns auth `8001`, chat `8002`, agent `8003`, and billing `8004`. Start databases/provider configuration before trying the features that depend on them. Vite usually listens on `5173`; if it chooses another port, update gateway `FRONTEND_URL` and restart the gateway.

## Authentication and browser sessions

1. The frontend signs in with Firebase Google popup or waits for Firebase to restore an existing browser user.
2. It obtains a Firebase ID token and sends `POST /api/auth/login` with `{ "token": "..." }`.
3. The gateway proxies auth routes to the auth service. Firebase Admin verifies the token; the verified UID is used as `firebaseId`.
4. Auth finds or creates the MongoDB profile, creates a cryptographically random UUID, and writes `session:<UUID>` to Redis with a three-day expiry.
5. Auth sets an HttpOnly `sessionID` cookie and returns the user. The browser sends that cookie with later API requests.
6. For protected routes, the gateway reads and parses the Redis snapshot and forwards its user ID as `x-user-id` to downstream services.
7. `GET /api/me` is handled by the gateway and returns its parsed snapshot without asking MongoDB.
8. `GET /api/auth/logout` forwards the cookie to auth. Auth deletes the Redis record and clears the cookie; the frontend signs out of Firebase and resets Redux after successful server logout.
9. `GET /api/auth/profile` validates the session and reads the current MongoDB profile, including the latest credit balance. The frontend uses this after the gateway session check so an older Redis snapshot does not hide a completed top-up.

The current cookie configuration is geared toward local HTTP (`secure: false`, `SameSite=Strict`). Review HTTPS, cookie domain, SameSite, and CORS settings before a production deployment. Login currently returns the MongoDB user document while `/api/me` returns the Redis snapshot, so consumer code should account for `_id` on login and `userId` on the session snapshot.

## Conversation and agent behavior

### Chat routes

The gateway protects `/api/chat/*` and forwards the verified user ID. Chat applies ownership checks when renaming conversations, reading messages, and saving messages.

| Browser route | Behavior |
| --- | --- |
| `POST /api/chat/create-conversation` | Create a conversation for the current user; optional title, default `New Chat` |
| `GET /api/chat/get-conversation` | List the current user's conversations newest first |
| `POST /api/chat/update-conversation` | Rename an owned conversation using `{ conversationId, title }` |
| `GET /api/chat/get-messages/:conversationId` | Return ordered messages after checking ownership |
| `POST /api/chat/save-conversation` | Save a user or assistant message; primarily called by agent service |

Conversation documents include title and Mongo user ID. Message documents include conversation ID, role, content, images, optional agent, artifacts, and timestamps. Artifact/file contents can be large; MongoDB document size limits still apply.

### Agent request

The browser sends `POST /api/agent/chat` with `{ conversationId, prompt }`, optionally including `agent` (`auto`, `chat`, `search`, `coding`, `pdf`, `ppt`, or `image`) and image metadata. The agent service requires the forwarded user ID, validates the conversation ID, checks ownership through its memory loader, saves the user turn, runs the LangGraph workflow, and saves the response through the chat service.

The automatic router selects chat, search, coding, PDF creation, PDF analysis, presentation, image generation, or image analysis. Search results feed into the chat node. Chat, search, PDF creation/analysis, and presentation use the configured Groq model; coding uses OpenRouter; image analysis uses Google Gemini and requires `GOOGLE_API_KEY`. Search requires Tavily. Image generation prepares a prompt with a language model, calls Pollinations, and stores output in S3 when available. PDF and PPT generation upload downloadable files to S3. S3 image URLs are signed for seven days; no-key Pollinations fallback URLs are temporary.

The workspace accepts text/code attachments up to 32 KB and PDF or PNG/JPEG/WebP uploads up to 10 MB. Uploaded images are analyzed; uploaded PDFs are text-extracted with the `pdftotext` utility (Poppler), split into overlapping chunks, embedded with Gemini, and indexed in Pinecone under a user-and-conversation namespace. Relevant passages are retrieved for the PDF question. If Pinecone or embeddings are unavailable, the request falls back to a bounded excerpt of extracted text. Configure the Pinecone index with 3072 dimensions for `gemini-embedding-001`. The agent service deletes uploaded temporary files after each request. Install Poppler in the agent runtime for PDF analysis; if it is unavailable, the service returns a user-facing error rather than crashing.

Before each accepted agent run, the agent service checks conversation ownership, resolves the selected mode, and asks auth to atomically deduct credits. Chat and search cost 1 credit; coding, PDF, PPT, and image requests cost 5 credits. Auto routing is charged at the resolved agent's rate. Insufficient balance returns HTTP `402` before the user message is saved or the specialist runs. If the downstream run or persistence fails after debit, the agent requests an idempotent refund. Successful responses include the remaining credit balance, which the frontend applies to the signed-in user's sidebar balance.

Auth exposes `POST /internal/credits/deduct` and `POST /internal/credits/refund` for service-to-service calls. Both require `x-internal-service-secret`. Deduction uses one MongoDB conditional update to prevent concurrent requests from taking the balance below zero; operation IDs make retries safe. Refunds are also idempotent and are accepted only for a recorded charge. These internal routes are not browser APIs.

Conversation memory is cached in Redis with a 24-hour TTL and a 20-message window. MongoDB remains the persisted source for conversation and message history. Browser abort stops waiting for the result; it does not guarantee the server-side model run is cancelled.

## Billing and Razorpay flow

The billing API is mounted behind gateway session protection at `/api/billing`. The sidebar's bottom-left top-up action opens the plan picker and Razorpay Checkout.

1. `GET /api/billing/plans` returns the catalog (`free`, `standard`, `premium`) with credits, INR price, and validity days.
2. `POST /api/billing/orders` (also `POST /api/billing/create-payment`) accepts `{ "planId": "standard" }`. Billing reads the gateway-forwarded `x-user-id`, rejects unknown/free plans, creates a Razorpay order in paise, and records a pending Payment document in MongoDB. It returns the public Razorpay `keyId`, order details, and selected plan.
3. The frontend opens Razorpay Checkout using that response and submits `razorpayOrderId`, `razorpayPaymentId`, and `razorpaySignature` to `POST /api/billing/verify-payment` after checkout succeeds.
4. Billing checks an HMAC signature with the Razorpay secret, looks up the order for the same user, fetches the payment from Razorpay, and confirms order ID, amount, currency, and captured status.
5. Billing marks the payment paid and calls auth's `/internal/payments/apply` endpoint with a shared service secret. Auth uses a Mongo atomic update and `processedPaymentIds` to apply a payment only once, even if the verification request is retried.
6. `GET /api/billing/payments` returns only the current user's payment history.

Payment prices are defined in rupees; Razorpay's order amount is converted to paise. The free plan is not a checkout order. Auth's `credits` and `totalCredits` are increased by paid plan credits; `plan` and `planExpireDate` are updated on fulfillment. Configure both the provider keys and the matching internal secret before accepting real payments. Use Razorpay test credentials for development.

## API reference

| Method | Route | Gateway handling | Downstream |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public proxy; Firebase token is verified by auth | Auth `/login` |
| `GET` | `/api/auth/logout` | Public proxy; auth validates cookie/Redis | Auth `/logout` |
| `GET` | `/api/auth/profile` | Auth validates cookie/Redis and reads current profile | Auth `/profile` |
| `GET` | `/api/me` | Redis session protection; handled locally | Gateway controller |
| `POST` | `/api/chat/create-conversation` | Protected; forwards `x-user-id` | Chat service |
| `GET` | `/api/chat/get-conversation` | Protected; forwards `x-user-id` | Chat service |
| `POST` | `/api/chat/update-conversation` | Protected; forwards `x-user-id` | Chat service |
| `GET` | `/api/chat/get-messages/:conversationId` | Protected; forwards `x-user-id` | Chat service |
| `POST` | `/api/agent/chat` | Protected; forwards `x-user-id` | Agent service |
| `GET` | `/api/billing/plans` | Protected; forwards `x-user-id` | Billing service |
| `POST` | `/api/billing/orders` | Protected; forwards `x-user-id` | Billing service |
| `POST` | `/api/billing/verify-payment` | Protected; forwards `x-user-id` | Billing service |
| `GET` | `/api/billing/payments` | Protected; forwards `x-user-id` | Billing service |

Auth's `/internal/payments/apply`, `/internal/credits/deduct`, and `/internal/credits/refund` routes are service-to-service routes and require `x-internal-service-secret`; they are not browser APIs.

## Quick connectivity checks

With services running:

```bash
curl -i http://localhost:8000/
curl -i http://localhost:8001/
curl -i http://localhost:8002/
curl -i http://localhost:8003/
curl -i http://localhost:8004/
curl -i http://localhost:5173/api/me
```

The `/api/me` request should return `401` without a session cookie. That confirms it reached the gateway's protected handler. Service root responses only prove that the process is reachable; they do not prove DB, Firebase, model, S3, or Razorpay connectivity.

Frontend static checks:

```bash
npm --prefix frontend run lint
npm --prefix frontend run build
```

Backend packages currently do not define automated test scripts.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| Vite displays a gateway connection error | Check gateway port `8000`, `VITE_SERVER_URL`, and restart Vite after changing its environment. |
| Browser CORS or cookie failure | Check exact `FRONTEND_URL`, `withCredentials`, gateway CORS credentials, browser origin, and cookie attributes. |
| Google popup fails | Check Firebase browser config, Google provider enablement, authorized domain, popup policy, and the displayed Firebase error. |
| Login returns `500` | Check auth logs, matching Firebase projects, service-account JSON, Firebase token, required profile fields, MongoDB, then Redis. |
| `/api/me` stays `401` after login | Inspect the login `Set-Cookie`, browser storage policy, Vite proxy, and whether gateway/auth use the same Redis endpoint/database. |
| Conversation list is empty or chat API returns `500` | Check chat MongoDB, `Chat_SERVICE`, gateway session, forwarded `x-user-id`, and conversation ownership. |
| Agent returns `502` | Check agent logs, `CHAT_SERVICE`, Redis memory, MongoDB, selected provider credential/model, Tavily, and S3 when artifact storage is involved. |
| PDF/PPT artifact generation fails | Check model credentials, S3 region/bucket/permissions, and agent logs for the failing stage. |
| Billing service fails at startup | Check `MONGO_URI`, Razorpay key ID/secret, and service port. Its Razorpay config rejects missing keys. |
| Order creation fails | Check Razorpay credentials/mode, network access, plan ID, and billing logs. Free plan checkout is intentionally rejected. |
| Razorpay reports successful payment but credits are unchanged | Check matching `INTERNAL_SERVICE_SECRET` in billing and auth, the auth service URL, payment captured status, and both service logs. Retrying verification is safe because auth records processed payment IDs. |
| Agent returns `402` | Check the user's `credits` and selected agent cost (chat/search 1; coding/PDF/PPT/image 5), then use the sidebar top-up action if needed. |
| Agent reports credit accounting unavailable | Check that auth and agent are running, `AUTH_SERVICE` points to auth, and both have the same `INTERNAL_SERVICE_SECRET`. |
| Logout does not complete | Inspect `/api/auth/logout`; frontend clears Firebase/Redux only after server logout succeeds. |

## Source map

| Area | Key files |
| --- | --- |
| Frontend boot/state | `frontend/src/main.jsx`, `App.jsx`, `redux/store.js`, `redux/userSlice.js`, `redux/conversationSlice.js` |
| Sign-in/session/logout | `frontend/src/pages/Home.jsx`, `frontend/src/feature/getCurrentUser.js`, `frontend/src/feature/logout.js`, `frontend/utils/firebase.js` |
| Workspace chat | `frontend/src/workspace/useConversation.js`, `Chat.jsx`, `Sidebar.jsx`, `Inspector.jsx`, `Preview.jsx` |
| Gateway | `backend/gateway/index.js`, `middleware/auth.middleware.js`, `utils/proxyWithHeaders.js` |
| Auth | `backend/services/auth/index.js`, `routes/auth.route.js`, `controllers/auth.controller.js`, `models/user.model.js` |
| Chat | `backend/services/chat/index.js`, `routes/chat.route.js`, `controllers/chat.controller.js`, `models/` |
| Agent | `backend/services/agent/index.js`, `controllers/agent.controller.js`, `graph/`, `agents/`, `config/` |
| Billing | `backend/services/billing/index.js`, `routes/billing.route.js`, `controllers/billing.controller.js`, `config/plans.js`, `config/razorpay.js`, `models/payment.model.js` |
| Shared Redis | `backend/shared/redis/redis.js`, `backend/docker-compose.yml` |
