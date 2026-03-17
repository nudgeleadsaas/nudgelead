# NudgeLead Changelog

## Mar 17, 2026 — STEP 1: Safe PWA Environment (/app only)

### Route Restructuring
- Moved all SaaS app routes under `/app` prefix
  - `/app/dashboard`, `/app/leads`, `/app/leads/:id`, `/app/settings`, `/app/templates`, `/app/admin`, `/app/follow-up`
  - `/app/subscription/success`, `/app/subscription/cancel`
- Marketing routes unchanged at root: `/`, `/real-estate`, `/pricing`, `/privacy`, `/terms`
- Legacy redirects: `/dashboard` → `/app/dashboard`, `/leads` → `/app/leads`, etc.

### PWA Setup (scoped to /app only)
- Created `manifest.json` with `scope: /app/` and `start_url: /app/dashboard`
- Created `sw.js` service worker handling only `/app/` routes
- Conditional manifest injection in `index.html` (only for /app paths)
- Service worker registration in `App.js` (only for /app paths)

### Files Modified
- `frontend/src/App.js` — Route definitions + SW registration
- `frontend/src/components/Sidebar.jsx` — Nav paths
- `frontend/src/components/AuthCallback.jsx` — Post-auth redirect
- `frontend/src/components/Onboarding.jsx` — Onboarding redirect
- `frontend/src/pages/Landing.jsx` — Login redirect
- `frontend/src/pages/Dashboard.jsx` — Internal navigations
- `frontend/src/pages/AllLeads.jsx` — Lead detail navigation
- `frontend/src/pages/LeadDetail.jsx` — Back navigation
- `frontend/src/pages/FollowUp.jsx` — Dashboard navigations
- `frontend/src/pages/Settings.jsx` — Settings/leads navigation
- `frontend/src/pages/Templates.jsx` — Sidebar onAddLead
- `frontend/src/pages/PricingPage.jsx` — Dashboard redirect
- `frontend/src/pages/SubscriptionSuccess.jsx` — Dashboard redirect
- `frontend/public/index.html` — Conditional manifest link
- `frontend/public/manifest.json` — New PWA manifest
- `frontend/public/sw.js` — New service worker
- `backend/routes/stripe.py` — Success/cancel/portal URLs
- `backend/server.py` — Gmail redirect + email template URLs

### Testing
- 100% pass rate: 27 backend tests + all Playwright frontend flows
- Test report: `/app/test_reports/iteration_9.json`
- Test file: `/app/backend/tests/test_pwa_routes.py`
