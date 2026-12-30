# Botato AI

Botato AI is a React workspace backed by small Express services. It supports Google sign-in, saved conversations, a routed AI assistant, generated artifacts, and Razorpay credit top-ups.

## What is in the repository

- **Frontend:** React 19, Vite, Redux Toolkit, Firebase Authentication, chat workspace, conversation history, artifact preview, inspector, and website studio.
- **Gateway:** Express on port `8000`. It serves the browser API, handles CORS and cookies, checks Redis sessions for protected routes, and forwards the authenticated user ID to downstream services.
- **Auth:** Firebase Admin token verification, MongoDB user profiles, and three-day Redis sessions.
- **Chat:** MongoDB conversation and message persistence, ownership checks, attachments metadata, and artifact metadata.
- **Agent:** LangGraph routing for chat, web search, coding, PDF, presentation, and image requests. It persists turns through the chat service. Image and document files use S3 when configured.
- **Billing:** Plan catalog, Razorpay order creation and verification, payment history, and idempotent credit application through the auth service.

## Architecture

- [System architecture](architecture.drawio)
- [Backend flows](backend/backend.drawio)
- [Frontend flows](frontend/frontend.drawio)
- [Detailed project guide and setup](PROJECT_GUIDE.md)

## Quick setup

Requirements: Node.js and npm, MongoDB, Redis (Docker is included for Redis), a Firebase project with Google sign-in, and the provider credentials for the features you intend to run.

Install each package from the repository root:

```bash
npm --prefix frontend ci
npm --prefix backend ci
npm --prefix backend/gateway ci
npm --prefix backend/services/auth ci
npm --prefix backend/services/chat ci
npm --prefix backend/services/agent ci
npm --prefix backend/services/billing ci
```

Create local, ignored `.env` files using the variable list in [Project setup](PROJECT_GUIDE.md#environment-configuration). Put the Firebase Admin service account at `backend/services/auth/serviceAccountKey.json`; this file is ignored by Git.

Start Redis:

```bash
docker compose -f backend/docker-compose.yml up -d redis
```

Then run these commands in separate terminals from the repository root:

```bash
cd backend/services/auth && npm run dev
cd backend/services/chat && npm run dev
cd backend/services/agent && npm run dev
cd backend/services/billing && npm run dev
cd backend/gateway && npm run dev
cd frontend && npm run dev
```

The frontend is normally at `http://localhost:5173`; the gateway is at `http://localhost:8000`. Service ports and configuration are documented in the project guide.

## Main browser API

All requests use the gateway. Protected routes require the `sessionID` cookie created at login.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Verify a Firebase ID token and create a backend session |
| `GET` | `/api/auth/logout` | Delete the Redis session and clear the cookie |
| `GET` | `/api/me` | Read the gateway's current session snapshot |
| `GET` | `/api/auth/profile` | Read the current MongoDB profile and credit balance |
| `POST` | `/api/chat/create-conversation` | Create a conversation |
| `GET` | `/api/chat/get-conversation` | List the signed-in user's conversations |
| `POST` | `/api/chat/update-conversation` | Rename an owned conversation |
| `GET` | `/api/chat/get-messages/:conversationId` | Read messages for an owned conversation |
| `POST` | `/api/agent/chat` | Route a prompt and persist both turns |
| `GET` | `/api/billing/plans` | Read the configured plan catalog |
| `POST` | `/api/billing/orders` | Create a Razorpay order for `{ "planId": "standard" }` |
| `POST` | `/api/billing/verify-payment` | Verify `{ "razorpayOrderId", "razorpayPaymentId", "razorpaySignature" }` and apply credits |
| `GET` | `/api/billing/payments` | Read the signed-in user's payment history |

The bottom-left **Top up credits** action opens the plan picker and Razorpay Checkout. `POST /api/billing/create-payment` is also supported as an alias for order creation. Razorpay order creation is for paid plans; the free plan does not use checkout. To apply paid credits, the auth and billing services must share `INTERNAL_SERVICE_SECRET`.

## Development checks

```bash
npm --prefix frontend run lint
npm --prefix frontend run build
```

Backend package manifests do not currently define automated test scripts. See [troubleshooting and service details](PROJECT_GUIDE.md) for configuration and runtime behavior.
