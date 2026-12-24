# Botato AI workspace

Run `npm ci` and `npm run dev` in this directory. Set `VITE_SERVER_URL` to the gateway origin and `VITE_FIREBASE_API_KEY` to the client key for the configured Firebase project. The gateway's `FRONTEND_URL` must match the browser origin. See [the project guide](../PROJECT_GUIDE.md) for the Firebase, Redis and MongoDB setup. The agent service also needs its model credentials and a `CHAT_SERVICE` URL pointing to the chat service.

## Gateway integration

| Action | Gateway route |
| --- | --- |
| Restore, establish, end session | GET /api/me, POST /api/auth/login, GET /api/auth/logout |
| List and create conversations | GET /api/chat/get-conversation, POST /api/chat/create-conversation |
| Read and rename a conversation | GET /api/chat/get-messages/:conversationId, POST /api/chat/update-conversation |
| Run the router and save both turns | POST /api/agent/chat with prompt and conversationId |

The agent service persists both messages. Regenerate submits the previous prompt as a new turn. History restores message text and timestamps. The agent name is available on the run response only. The graph currently receives the latest prompt without earlier messages. To add conversational memory, load prior turns in the agent controller and include them in model input.

## Current backend boundaries

- The graph registers six agents. General chat implements model execution. The search, coding, image, PDF and presentation nodes still need implementations. The roster reflects this availability. Agent selection is automatic.
- The inspector records browser request dispatch, confirmed conversation creation, returned agent results and errors. Reopened conversations use saved message timestamps. For live token streaming, progress and handoffs, expose a run identifier and an authenticated event stream carrying tokens and node lifecycle events. Persist run metadata for replay.
- Stop waiting aborts the browser request. The server may still finish and save a reply. Server cancellation needs a run cancellation route and abort propagation into the graph.
- Fenced code and supported Markdown file links in assistant responses populate the artifact panel. PDF uses the browser viewer. DOCX and PPTX have text previews, with slide navigation for PPTX. Older binary Office files download. File hosts must support access from the workspace origin, including CORS for downloads and Office previews. For native generation, implement the specialist nodes, store output files and return authorized file URLs, MIME types and filenames on runs and history.
- Text and code attachments up to 32 KB are read on the device and included in the submitted prompt. Binary uploads and server-side upload progress need a multipart storage endpoint and attachment references on messages.
- Saved conversations and project membership use account-scoped browser storage. Cross-device organization requires persistent fields or collection routes in the chat service.

Run `npm run lint` and `npm run build` for static and production-build checks.
