/* ==========================================================================
   Chakra3D — deployment config (edit this one file per environment)
   --------------------------------------------------------------------------
   Same-origin deployment (default): the Spring Boot backend serves this
   frontend AND the API, so the base stays empty.

   Split deployment: frontend on Vercel, backend on Render — set the base to
   the Render service URL, e.g.
       window.CHAKRA_API_BASE = 'https://chakra3d.onrender.com';
   The backend's CORS list (CORS_ALLOWED_ORIGINS) must include the Vercel
   origin or the browser will block the API calls.
   ========================================================================== */
window.CHAKRA_API_BASE = '';
