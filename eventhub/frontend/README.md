# EventHub Frontend

The EventHub web app is built with React 18, Vite, plain JavaScript, Axios, and React Router.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The Vite development server proxies `/api` requests to the local API Gateway at `http://localhost:8081` by default. Set `GATEWAY_URL` to override the target.

If the Gateway or its authentication endpoint is unavailable, sign-in and account creation fall back to a local mock account and store its token and user profile in `localStorage`. The events page also has a curated sample catalog so the interface remains usable without the Catalog service. Event artwork is loaded from Unsplash.

Use the role selector on the sign-in page to preview attendee, organizer, and admin experiences. Local sign-in is a UI convenience only and does not provide production authentication.
