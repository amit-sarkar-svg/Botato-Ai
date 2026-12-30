# Frontend workspace

The frontend is a React 19 application served by Vite. It provides Google sign-in, a chat workspace, conversation history, an inspector, artifact previews, local projects/library views, and a website studio.

## Run it

From this directory:

```bash
npm ci
npm run dev
```

Create an ignored `.env` file with:

```dotenv
VITE_SERVER_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=<web-api-key>
```

In development, Axios sends same-origin `/api` requests and Vite proxies them to `VITE_SERVER_URL`. In preview/production, Axios uses `VITE_SERVER_URL` directly. Set the gateway's `FRONTEND_URL` to the exact browser origin and allow that origin in Firebase Authentication.

The Firebase browser key is public configuration. Restrict it in Google Cloud/Firebase to the project's approved web APIs and origins. Never put Firebase Admin, model-provider, AWS, or Razorpay secrets in this file.

## How startup and sign-in work

1. `main.jsx` mounts the app with the Redux store. `App.jsx` requests the current backend user.
2. `GET /api/me` checks the `sessionID` cookie through the gateway and Redis.
3. If the backend session is missing, the frontend waits for Firebase's restored auth state. If a Firebase user exists, it gets an ID token and calls `POST /api/auth/login` to create a new backend session.
4. The sign-in dialog opens only when the user chooses sign-in or a protected action requires it. It uses Google popup authentication and then the same backend login route.
5. `GET /api/auth/logout` deletes the server session before Firebase and Redux are cleared.

`userdata` in Redux has three states: `undefined` while restoration is pending, `null` when signed out, and a user object when signed in.

## Workspace and API behavior

- `useConversation.js` owns active conversation data, message submission, aborting browser requests, title updates, and artifact updates.
- The chat service stores conversation and message documents in MongoDB. The gateway forwards `x-user-id` only after validating the session.
- `POST /api/agent/chat` accepts a prompt, conversation ID, optional agent choice, and image metadata. The agent workflow saves both user and assistant turns through the chat service.
- Generated files and images are returned as artifacts. PDF uses the browser PDF viewer; supported office formats have previews or download behavior in the workspace.
- The Inspector shows request, agent, result, artifact, and error activity available to the browser. It is not a server-side tracing system.
- The sidebar's bottom-left **Top up credits** action opens the plan picker, loads available plans, and starts Razorpay Checkout. Payment details are sent to the backend for signature and provider verification before the UI updates the balance.

See the [system architecture](../architecture.drawio), [frontend flow diagrams](frontend.drawio), and [project guide](../PROJECT_GUIDE.md) for the complete service setup and API details. Paid top-ups require Razorpay keys and the shared internal secret configured in the auth and billing services.

## Useful commands

```bash
npm run dev
npm run lint
npm run build
npm run preview
```
