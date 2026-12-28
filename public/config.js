// Runtime configuration for the NEXORA AI frontend.
//
// Empty apiBase means: call the Node server that serves these pages
// (the default when you run `node server.mjs` or Docker).
//
// Split hosting (frontend on Vercel, backend on Render):
// 1. Deploy the backend first and copy its address, for example
//    https://nexora-ai-api.onrender.com
// 2. Put that address below, save, and deploy the frontend again:
//    window.NEXORA_CONFIG = { apiBase: "https://nexora-ai-api.onrender.com" };
// 3. On the backend, set ALLOWED_ORIGINS to your Vercel address
//    (or to https://*.vercel.app).
//
// This file is public. Put API keys only in backend environment variables.

window.NEXORA_CONFIG = { apiBase: "[https://nexora-ai-yrmv.onrender.com](https://nexora-ai-yrmv.onrender.com)" };
