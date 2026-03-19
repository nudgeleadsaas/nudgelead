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


## Mar 19, 2026 — Structured Lead Fields + AI 3-Option Follow-Up Generator

### Google OAuth Fix
- Fixed hardcoded redirect_uri in Google OAuth callback (was stuck on nudgelead.com)
- Now dynamically derives from X-Forwarded-Host / Host / request URL for any environment

### Enhanced Lead Data Model
- Added 6 new fields: lead_type (Buyer/Seller/Investor), price_range, timeline, motivation, last_interaction, lead_temperature (Hot/Warm/Cold)
- Auto-computed `days_since_last_contact` in all API responses
- Updated LeadBase, LeadCreate, LeadUpdate, LeadResponse Pydantic models
- Updated demo leads with structured data
- All fields optional with None defaults (backwards compatible)

### Updated Lead Form UI
- Reorganized form into 3 sections: Basic Info, Buying/Selling Details, Engagement
- Lead Temperature as toggle buttons (Hot/Warm/Cold) with color coding
- Section headers with icons and dividers
- All new fields have proper data-testid attributes

### Lead Cards & Detail Page
- LeadCard shows lead_type and lead_temperature badges
- LeadDetail header shows lead_type, temperature, price_range, timeline, days_since_last_contact badges
- LeadDetail shows motivation and last_interaction in notes card

### AI 3-Option Text Message Generator
- New endpoint: POST /api/ai/generate-followups
- Generates 3 personalized SMS options using different angles: Opportunity, Insight, Soft CTA
- Uses all structured lead fields for deep personalization
- Stores results in ai_suggestions collection
- Frontend: "Generate 3 Options" button in AIModal Text tab
- Options shown as clickable cards with angle icons; selecting one populates message editor
- Improved error handling when AI budget is exhausted

### AI Prompt Enhancement
- Updated AI prompts in generate_followup_drafts and suggest_followup to use all new structured fields
- Lead context now includes lead_type, price_range, timeline, motivation, last_interaction, temperature

### Files Modified
- `backend/server.py` — Models, endpoints, AI prompts, demo leads, Google OAuth fix
- `frontend/src/components/LeadFormModal.jsx` — Rewritten with 3 sections
- `frontend/src/components/AIModal.jsx` — Rewritten with 3-option generator
- `frontend/src/components/LeadCard.jsx` — New badges
- `frontend/src/pages/LeadDetail.jsx` — New badges + motivation/interaction display

### Testing
- Backend: 100% (10/10 field tests + 6/6 code-level AI tests passed)
- Frontend: All Playwright flows verified
- Test reports: `/app/test_reports/iteration_14.json`, `/app/test_reports/iteration_15.json`
