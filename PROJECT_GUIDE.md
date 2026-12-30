# Botato-Ai Project Guide

This document explains the project from the beginning, how the frontend and backend are connected, and the concepts used in the current implementation. It is meant to be a revision guide as well as a record of the work done so far.

## 1. Project overview

Botato-Ai currently has two main parts:

1. **Frontend** - A React application built with Vite.
2. **Backend** - A small microservice-style Node.js setup with:
   - a gateway service on port `8000`
   - an authentication service on port `8001`

The project is currently implementing Google login:

```text
React button
  -> Firebase Google popup
  -> Firebase returns a signed ID token
  -> React sends the token to the gateway
  -> Gateway forwards the request to the auth service
  -> Auth service verifies the token with Firebase Admin
  -> Auth service finds or creates a MongoDB user
  -> Auth service sets a session cookie
  -> React receives the login response
```

The project uses ES modules (`"type": "module"` in the package files), so imports use `import` and `export` syntax.

---

## 2. Repository structure

```text
Botato-Ai/
├── PROJECT_GUIDE.md
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   └── App.jsx
│   ├── utils/
│   │   ├── axios.js
│   │   └── firebase.js
│   ├── .env
│   ├── .gitignore
│   └── package.json
└── backend/
    ├── .gitignore
    ├── gateway/
    │   ├── index.js
    │   ├── .env
    │   └── package.json
    └── services/
        └── auth/
            ├── index.js
            ├── .env
            ├── serviceAccountKey.json
            ├── config/
            │   ├── db.js
            │   └── firebase.js
            ├── controllers/
            │   └── auth.controller.js
            ├── models/
            │   └── user.model.js
            └── routes/
                └── auth.route.js
```

The `backend/services/chat` and `backend/shared` directories exist but do not currently contain implemented application code.

---

## 3. Important concepts

### 3.1 React

React is a JavaScript library used to build the user interface. A component is a reusable piece of UI.

In this project:

- `frontend/src/main.jsx` mounts the React application into the HTML element with `id="root"`.
- `frontend/src/App.jsx` contains the login button and login logic.
- `StrictMode` is enabled in development. React may run some development checks twice, but it does not create a second real application.

### 3.2 Vite

Vite is the development server and build tool for the frontend.

It provides:

- fast development startup
- hot reload during development
- production bundling with `npm run build`

The frontend runs on the Vite default port, normally `http://localhost:5173`.

### 3.3 Node.js

Node.js runs JavaScript outside a browser. The backend gateway and auth service are Node.js applications.

Each backend service is a separate Node.js process:

- gateway process: port `8000`
- auth process: port `8001`

The processes communicate over HTTP.

### 3.4 Express

Express is a Node.js framework for creating HTTP servers and routes.

Examples in this project:

- `app.listen(...)` starts a server.
- `app.use(...)` adds middleware or mounts a router.
- `app.get(...)` handles a GET request.
- `router.post("/login", login)` handles a POST request.

### 3.5 Middleware

Middleware is code that runs between receiving a request and sending a response.

The project uses middleware for:

- `express.json()` - parses JSON request bodies
- `cors()` - controls browser cross-origin access
- `cookieParser()` - parses incoming cookies
- `express-http-proxy` - forwards requests to another service

Middleware order matters. A request passes through middleware in the order it is registered.

### 3.6 CORS

CORS means **Cross-Origin Resource Sharing**.

It is a browser security rule that controls whether a page from one origin can make a request to another origin.

An origin consists of:

- protocol, for example `http`
- host, for example `localhost`
- port, for example `5173`

Therefore, these are different origins:

```text
http://localhost:5173
http://localhost:8000
```

The frontend runs on `5173`, while the gateway runs on `8000`. The browser therefore requires CORS permission.

The gateway uses:

```js
cors({
  origin: process.env.FRONTEND_URL,
  credentials: true
})
```

This allows the configured frontend origin and permits credentials such as cookies.

`withCredentials: true` in the frontend Axios client tells Axios to include credentials in cross-origin requests.

### 3.7 Proxy

A proxy forwards a request from one server to another.

The gateway is a reverse proxy for `/auth` requests:

```text
browser -> gateway:8000/auth/login
gateway -> auth service:8001/login
```

The gateway uses `express-http-proxy`. Its `proxyReqPathResolver` changes the path before forwarding:

- incoming gateway path: `/login`
- forwarded auth-service path: `/login`

The gateway mount point is `/auth`, so Express removes `/auth` from the request before the proxy resolver is called.

### 3.8 API and REST

An API is a set of rules that lets one application communicate with another.

The login endpoint is currently:

```text
POST http://localhost:8000/auth/login
```

The frontend sends JSON:

```json
{
  "token": "Firebase ID token"
}
```

The auth service returns JSON on success or failure.

### 3.9 Axios

Axios is an HTTP client used by the frontend.

`frontend/utils/axios.js` creates one configured Axios instance:

```js
const api = axios.create({
  baseURL: import.meta.env.VITE_SERVER_URL,
  withCredentials: true
});
```

The frontend then uses:

```js
api.post("auth/login", { token })
```

Because `baseURL` is `http://localhost:8000`, the final URL is:

```text
http://localhost:8000/auth/login
```

### 3.10 Environment variables

Environment variables are configuration values supplied outside the source code.

Vite only exposes variables that begin with `VITE_` to frontend code. The frontend reads:

- `VITE_FIREBASE_API_KEY`
- `VITE_SERVER_URL`

Backend services use `process.env`:

Gateway:

- `PORT`
- `Auth_SERVICE`
- `FRONTEND_URL`

Auth service:

- `PORT`
- `MONGO_URI`

`dotenv.config()` loads a `.env` file from the process's current working directory. This is why backend commands should be run from the service directory:

```text
backend/gateway
backend/services/auth
```

If you run `node backend/services/auth/index.js` from the repository root, the auth service will look for a `.env` in the repository root instead of `backend/services/auth/.env`.

### 3.11 Firebase Authentication

Firebase Authentication manages Google sign-in.

On the frontend:

1. `initializeApp(...)` initializes the Firebase web app.
2. `getAuth(app)` creates the Firebase Auth instance.
3. `GoogleAuthProvider` describes Google as the sign-in provider.
4. `signInWithPopup(auth, googleProvider)` opens Google's sign-in popup.
5. After success, `user.getIdToken()` returns a Firebase ID token.

The Firebase ID token is a signed JWT. It proves that Firebase authenticated the user.

The frontend does not use the Google account's password. Google handles authentication, and Firebase gives the application a token.

### 3.12 Firebase Admin

Firebase Admin runs on the backend and has privileged Firebase capabilities.

The auth service uses:

```js
getAuth(firebaseApp).verifyIdToken(token)
```

This verifies that:

- the token is valid
- it was signed by Firebase
- it has not expired
- it belongs to the configured Firebase project

The decoded token contains values such as:

- `uid`
- `name`
- `email`
- `picture`

The backend must never trust a frontend-provided user identity without verifying the token.

### 3.13 JWT

JWT means **JSON Web Token**.

A JWT is a compact signed string containing claims about a user. Firebase ID tokens are JWTs.

The auth service verifies the token instead of decoding it without verification. Verification is important for security.

### 3.14 MongoDB and Mongoose

MongoDB is a document database. It stores data as BSON documents, which are similar to JSON objects.

Mongoose is an Object Data Modeling library for MongoDB. It provides:

- schemas
- validation
- model methods
- query helpers

The project uses `mongoose.connect(process.env.MONGO_URI)` to connect.

The `User` model describes the fields stored in MongoDB:

- `firebaseId`
- `name`
- `email`
- `avatar`
- `createdAt`
- `updatedAt`

The `timestamps: true` option makes Mongoose create and maintain `createdAt` and `updatedAt`.

### 3.15 Cookies and sessions

A cookie is a small piece of data stored by the browser.

The auth controller creates a random `sessionID` and sends it as a cookie:

```js
res.cookie("sessionID", sessionID, {
  httpOnly: true,
  secure: false,
  sameSite: "strict",
  maxAge: 3 * 24 * 60 * 60 * 1000
})
```

Important cookie properties:

- `httpOnly: true` means JavaScript cannot read the cookie.
- `secure: false` allows the cookie over local HTTP. Production HTTPS should use `secure: true`.
- `sameSite: "strict"` limits when the browser sends the cookie.
- `maxAge` controls the cookie lifetime.

The current implementation creates the cookie, but does not yet store the session ID in a database or validate it on later protected requests.

### 3.16 Async/await

`async` and `await` make asynchronous code easier to read.

For example:

```js
const data = await signInWithPopup(...)
const token = await data.user.getIdToken()
```

The code waits for the popup and token operations before continuing.

`try/catch` handles errors from asynchronous operations.

### 3.17 ES modules

ES modules use:

```js
import value from "./file.js";
export default value;
```

The project package files set `"type": "module"`, so Node.js interprets `.js` files as ES modules.

When importing a local file, include the `.js` extension.

---

## 4. Frontend flow in detail

### 4.1 Application startup

`frontend/src/main.jsx`:

1. imports React's `StrictMode`
2. imports `createRoot`
3. imports the global stylesheet
4. imports `App`
5. renders `<App />` in the `root` element

### 4.2 Firebase setup

`frontend/utils/firebase.js`:

1. imports Firebase functions
2. reads `VITE_FIREBASE_API_KEY`
3. creates a Firebase application
4. creates a Firebase Auth instance
5. creates a Google provider
6. exports `auth` and `googleProvider`

The Firebase web API key is expected to be public configuration for a browser app. Firebase security still depends on Authentication settings, authorized domains, and backend verification.

### 4.3 Login button

`frontend/src/App.jsx` defines `googleSignIn()`.

When the button is clicked:

1. `signInWithPopup(auth, googleProvider)` opens Google sign-in.
2. Firebase returns a user credential.
3. `data.user.getIdToken()` obtains the Firebase ID token.
4. `handleLogin(token)` sends the token to the backend.

The current function name is `handllelogin` because of a spelling mistake. It works, but a future cleanup should rename it to `handleLogin`.

### 4.4 Backend request

The frontend Axios instance sends:

```text
POST http://localhost:8000/auth/login
Content-Type: application/json
```

The body is:

```json
{
  "token": "..."
}
```

The `api.post("auth/login", ...)` URL is relative to `baseURL`. The Axios base URL must not contain an inline comment.

---

## 5. Backend flow in detail

### 5.1 Gateway startup

`backend/gateway/index.js`:

1. loads environment variables
2. creates an Express app
3. adds `cookieParser`
4. adds CORS
5. mounts the `/auth` proxy
6. starts the gateway on port `8000`

The gateway has an additional root route:

```text
GET /
```

It responds with `Hello from the gateway!`.

### 5.2 Gateway proxy

The gateway receives:

```text
POST /auth/login
```

The `/auth` mount point removes `/auth`, leaving `/login`. The proxy forwards this to `Auth_SERVICE`, normally `http://localhost:8001`.

The resolver also maps a bare `/auth` request to `/login`.

### 5.3 Auth service startup

`backend/services/auth/index.js`:

1. loads environment variables
2. creates an Express app
3. enables JSON parsing
4. mounts the auth router
5. starts on port `8001`
6. connects to MongoDB

The auth service route is:

```text
POST /login
```

This route is reached through the gateway as:

```text
POST /auth/login
```

### 5.4 Auth route

`backend/services/auth/routes/auth.route.js` maps:

```text
POST /login -> login controller
```

### 5.5 Login controller

`backend/services/auth/controllers/auth.controller.js`:

1. reads `token` from the request body
2. verifies the token with Firebase Admin
3. uses the decoded `uid` to find a MongoDB user
4. creates the user if it does not exist
5. creates a random session ID
6. sends the session ID as an HTTP-only cookie
7. returns the user and success message

The controller uses decoded Firebase values for the user's name, email, and picture.

The frontend currently sends only `{ token }`, so the `firebaseId`, `name`, `email`, and `avatar` fields from `req.body` are not needed for normal Google login. The Firebase ID token is the source of truth.

### 5.6 MongoDB model

`backend/services/auth/models/user.model.js` defines a Mongoose schema.

The model validates:

- `firebaseId` is required and unique
- `name` is required
- `email` is required and unique
- `avatar` is required

`timestamps: true` adds created and updated timestamps.

### 5.7 Firebase Admin setup

`backend/services/auth/config/firebase.js` initializes Firebase Admin using `serviceAccountKey.json`.

The service account key is a sensitive server credential. It must not be committed to Git or shared publicly.

The current repository has a service account key file as an untracked file. It should be kept local and protected. A production application should use a secure secret manager or server environment variable instead.

---

## 6. Complete login sequence

```text
1. User clicks "continue with google".

2. App.jsx calls signInWithPopup().

3. Google opens a popup and the user signs in.

4. Firebase returns a user credential.

5. getIdToken() creates/returns a Firebase ID token.

6. Axios POSTs the token to:
   http://localhost:8000/auth/login

7. The browser sends the request with CORS rules.

8. The gateway receives /auth/login.

9. The gateway proxy forwards /login to:
   http://localhost:8001/login

10. The auth service parses JSON with express.json().

11. The auth route calls the login controller.

12. Firebase Admin verifies the ID token.

13. The controller uses decodedToken.uid as the Firebase user ID.

14. Mongoose searches for the user.

15. If the user does not exist, Mongoose creates it.

16. The controller creates a random session ID.

17. The auth service sends a sessionID cookie.

18. The frontend receives a success JSON response.
```

---

## 7. What has been done so far

### 7.1 Git ignore and generated files

The backend `.gitignore` was updated to ignore:

- `node_modules/`
- `.env`
- `.env.*`
- all environment variants except `.env.example`

Tracked `node_modules` files and `.env` files were removed from the Git index while remaining on disk.

This prevents generated dependencies and local secrets from being committed.

### 7.2 Google sign-in frontend

The frontend login flow was added:

- imported `signInWithPopup`
- imported `auth` and `googleProvider`
- imported `GoogleAuthProvider` in the Firebase config
- added `onClick={googleSignIn}` to the button
- added `try/catch` error logging
- added Firebase ID-token retrieval

### 7.3 Axios API client

The frontend was connected to the backend through:

- `frontend/utils/axios.js`
- `VITE_SERVER_URL`
- `api.post("auth/login", { token })`

The `.env` server URL was corrected so it contains only:

```text
http://localhost:8000
```

An inline comment was removed because it became part of the URL.

### 7.4 Gateway fixes

The gateway was updated to:

- import `express-http-proxy`
- import `cors`
- import `cookieParser`
- enable CORS for the frontend origin
- mount `/auth` on the proxy
- resolve the forwarded path

The gateway previously crashed because `proxy` and `cookieParser` were not imported.

### 7.5 Auth service fixes

The auth service was updated to:

- import the auth router
- enable `express.json()`
- mount the router
- import `crypto`
- import `User`
- use `firebaseApp` when verifying tokens
- convert the user schema to a proper `mongoose.Schema`
- enable timestamps

The auth service previously crashed because `router` was not imported.

### 7.6 Backend verification

The backend services were started and tested:

- gateway starts on port `8000`
- auth service starts on port `8001`
- MongoDB connection succeeds
- a POST to `/auth/login` reaches the auth service
- an invalid token produces a Firebase verification error rather than a connection refusal

The frontend production build was also run successfully.

---

## 8. Current known issues and limitations

### 8.1 The frontend has an unused React import

`frontend/src/App.jsx` currently imports `React`, but modern JSX transformation does not require it. ESLint reports this as unused.

It can be removed in a future cleanup.

### 8.2 The login helper name contains a typo

`handllelogin` works but is unclear.

It should be renamed to `handleLogin`.

### 8.3 The auth controller returns HTTP 500 for invalid tokens

Invalid or expired Firebase tokens should normally return a `401 Unauthorized` response rather than `500`.

The current catch block returns `500` for every error, including token verification failures.

### 8.4 Session storage is incomplete

The controller creates a session ID cookie but does not persist that session ID or verify it on later requests.

A complete session system would:

- store the session in MongoDB or Redis
- validate the cookie on protected routes
- delete/rotate sessions on logout

### 8.5 Cookie settings are development-only

The current cookie uses:

```js
secure: false
sameSite: "strict"
```

`secure: false` is appropriate for local HTTP. Production HTTPS should use `secure: true`.

### 8.6 Sensitive files need protection

The auth service has a Firebase `serviceAccountKey.json` file. It must not be committed.

The backend `.gitignore` currently ignores `.env` files but does not ignore `serviceAccountKey.json`.

The frontend `.gitignore` currently does not ignore `.env`.

These ignore rules should be reviewed before the next commit.

### 8.7 Firebase popup browser warning

The browser console can show a `Cross-Origin-Opener-Policy` warning or a message about `window.closed`.

This is usually a browser popup-policy warning. The important distinction is:

- a warning may appear while sign-in still works
- `ERR_CONNECTION_REFUSED` means the backend server is not running or is unreachable
- `api is not defined` means a frontend import is missing

The current backend connection issue was fixed by starting both services and correcting their imports.

---

## 9. How to run the project

Run each process in a separate terminal.

### Terminal 1: frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

### Terminal 2: gateway

```bash
cd backend/gateway
npm install
npm run dev
```

Gateway URL:

```text
http://localhost:8000
```

### Terminal 3: auth service

```bash
cd backend/services/auth
npm install
npm run dev
```

Auth service URL:

```text
http://localhost:8001
```

The auth service needs a valid `MONGO_URI` in its `.env`.

The gateway needs:

```text
Auth_SERVICE=http://localhost:8001
FRONTEND_URL=http://localhost:5173
```

The frontend needs:

```text
VITE_FIREBASE_API_KEY=...
VITE_SERVER_URL=http://localhost:8000
```

Do not paste real secret values into this guide or commit `.env` files.

---

## 10. Useful checks and troubleshooting

### Check whether the gateway is running

```bash
curl http://localhost:8000/
```

Expected response:

```text
Hello from the gateway!
```

### Check the auth route through the gateway

Use an intentionally invalid token:

```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"token":"invalid"}'
```

The response should be a Firebase token verification error, not `ERR_CONNECTION_REFUSED`.

### If the browser says `ERR_CONNECTION_REFUSED`

Check:

1. Is the gateway running on `8000`?
2. Is the auth service running on `8001`?
3. Does `VITE_SERVER_URL` point to `http://localhost:8000`?
4. Did the gateway load `Auth_SERVICE=http://localhost:8001`?

### If the browser says CORS policy blocked

Check:

1. Is `FRONTEND_URL` exactly `http://localhost:5173`?
2. Is the gateway CORS middleware enabled?
3. Is the frontend running on the configured origin?

### If the auth service says `MONGO_URI` is undefined

Run the auth service from `backend/services/auth`, because `dotenv` loads `.env` from the current working directory.

### If Firebase says `api is not defined`

The frontend was missing the `api` Axios import. It should import:

```js
import api from '../utils/axios'
```

### If the auth service says `router is not defined`

It must import:

```js
import router from "./routes/auth.route.js";
```

### If the gateway says `cookieParser is not defined`

It must import:

```js
import cookieParser from "cookie-parser";
```

---

## 11. Revision checklist

Use this checklist to revise the project:

1. Explain the difference between frontend and backend.
2. Draw the login flow from button to MongoDB.
3. Explain why CORS is needed.
4. Explain why the gateway is a proxy.
5. Explain the purpose of `express.json()`.
6. Explain why Firebase ID tokens must be verified by Firebase Admin.
7. Explain why the frontend should not trust a user object without backend verification.
8. Explain the difference between `apiKey`, Firebase ID token, and service account key.
9. Explain the purpose of `MONGO_URI`.
10. Explain the difference between `httpOnly` cookies and normal JavaScript-readable cookies.
11. Explain why `dotenv` depends on the current working directory.
12. Explain why a frontend `VITE_` variable is exposed to browser code.
13. Explain why `node_modules`, `.env`, and service account keys should not be committed.
14. Explain the difference between a Firebase web API key and a Firebase Admin service account key.

---

## 12. Guide maintenance notes

This file should be updated whenever:

- a new service is added
- a route or request flow changes
- a new environment variable is introduced
- authentication or session behavior changes
- a new database model is added
- a major bug is fixed
- a new concept is introduced

When updating this guide:

- explain the concept before showing code
- show how the new piece connects to existing parts
- avoid copying real API keys, passwords, MongoDB credentials, or service account JSON
- record the reason for a fix, not only the final code
