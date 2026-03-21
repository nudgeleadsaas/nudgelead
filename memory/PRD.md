# NudgeLead - Product Requirements Document

## Original Problem Statement
Build NudgeLead - an AI-powered follow-up assistant for real estate agents that helps them never forget to follow up with leads and uses AI to suggest what to say and when to say it.

## User Personas
- **Primary**: Solo and small-team real estate agents who manage leads manually (email, phone, texts)
- **Need**: Reminders + suggested follow-ups without AI sending messages automatically
- **Pain Point**: Lose deals because they forget to follow up or don't know what to say

## Core Requirements (Static)
1. User Accounts - Email/password + Google OAuth
2. Lead Management - CRUD with fields: name, email, phone, notes, status, follow-up date, last contacted, lead_type, price_range, timeline, motivation, last_interaction, lead_temperature
3. Follow-Up Dashboard - Leads sorted by urgency (overdue, today, upcoming)
4. AI Follow-Up Suggestions - Generate personalized messages using lead context
5. AI 3-Option Text Generator - Generate 3 text messages (Opportunity, Insight, Soft CTA) using structured lead data
6. Editable AI Output - Copy/edit suggestions, no automatic sending
7. Daily Email Summaries - Send follow-up reminders via email

## What's Been Implemented (Mar 17, 2026)

### PWA Environment & Route Restructuring (STEP 1)
- ✅ All SaaS app routes moved under `/app` prefix
- ✅ Marketing routes unchanged at root: `/`, `/real-estate`, `/pricing`, `/privacy`, `/terms`
- ✅ App routes: `/app/dashboard`, `/app/leads`, `/app/settings`, `/app/templates`, `/app/admin`, `/app/follow-up`
- ✅ Legacy redirects: old paths (e.g., `/dashboard`) auto-redirect to new `/app/dashboard`
- ✅ PWA manifest.json scoped to `/app/` with `start_url: /app/dashboard`
- ✅ Service worker (`sw.js`) only handles `/app/` routes
- ✅ Manifest conditionally injected only when user is on `/app` routes
- ✅ Backend redirect URLs updated (Stripe, Gmail, email templates)
- ✅ All sidebar navigation, auth callbacks, and internal links updated

### Auth Cookie Fixes (Mar 17, 2026)
- ✅ Standardized `samesite` to `"lax"` across all auth endpoints (was `"none"` for login/register)
- ✅ Created `_set_auth_cookie()` and `_clear_auth_cookie()` helpers for consistent cookie handling
- ✅ `_get_cookie_domain()` checks Host, X-Forwarded-Host, Origin, Referer headers (handles proxy envs)
- ✅ Logout clears cookies both with and without domain (handles legacy cookies)
- ✅ Added debug logging to `get_current_user` for auth failure diagnosis

### PWA Implementation (Mar 17, 2026)
- ✅ manifest.json: name=NudgeLead, scope=/app/, start_url=/app/dashboard, display=standalone, theme=#1f7a63, bg=#ffffff
- ✅ 192x192 and 512x512 PNG icons generated from logo (both `any` and `maskable` purpose)
- ✅ Service worker (sw.js) scoped to /app/ with network-first strategy
- ✅ SW registers via useEffect in AppRouter when pathname starts with /app
- ✅ Apple PWA meta tags (apple-touch-icon, apple-mobile-web-app-capable)

### Service Worker v2 (Mar 17, 2026)
- ✅ Cache-first for static assets (JS, CSS, PNG, JPG, SVG, ICO, fonts) with background refresh
- ✅ Network-only for API, auth, and lead data — never cached
- ✅ NEVER_CACHE blocklist: /api/, /auth/, /leads, /socket, hot-update
- ✅ Only caches same-origin assets, ignores cross-origin requests

### PWA Install Prompt (Mar 17, 2026)
- ✅ Smart install banner: only on /app routes, 10s delay after page load
- ✅ Android: captures `beforeinstallprompt`, triggers native install dialog
- ✅ iOS: detects Safari, shows "Add to Home Screen" instructions
- ✅ "Not now" dismisses for 30 days (localStorage)
- ✅ Doesn't show if app already installed (standalone mode check)

### Daily Email Redesign (Mar 18, 2026)
- ✅ Subject lines: personal + urgent (e.g., "Jimmy Jones is about to go cold (3 min fix)")
- ✅ Headline: "{X} Follow-Ups That Could Save Deals" with urgency subtext
- ✅ Lead cards: name, context, "Suggested Message" block with AI draft, "Why now" reason
- ✅ Urgency block: "These leads are going cold" with consequence language
- ✅ CTA: "Start {N}-Minute Session →"; removed broken logo

### SMS Opt-In Onboarding (Mar 18, 2026)
- ✅ SMS opt-in screen shown during onboarding for first-time users
- ✅ Saves phone_number, sms_opt_in, sms_opt_in_timestamp to user profile
- ✅ Skipped if sms_opt_in already true; phone update available in Settings
- ✅ Replaced push notification prompt with SMS opt-in flow

### Custom Notification Prompt (Mar 17, 2026)
- ✅ Replaced OneSignal default slidedown with custom NudgeLead prompt
- ✅ "Never miss a follow-up" / "Get reminders when it's time to reach out to your leads."
- ✅ "Enable Notifications" triggers OneSignal permission prompt; "Not Now" dismisses for 7 days
- ✅ Only shows on /app routes, after login, 7s delay, permission === "default"
- ✅ Hidden if already granted/denied; stored in localStorage (`nudgelead_notif_dismiss`)

### Follow-Up Reminder System (Mar 17, 2026)
- ✅ Hourly background job (`run_follow_up_reminder_job`) finds overdue leads per user
- ✅ Sends OneSignal push: "Follow-Up Reminder" / "You have N leads that need a follow-up."
- ✅ Deep-links to `/app/leads?filter=needs_follow_up`
- ✅ 24-hour dedup via `notification_log` MongoDB collection
- ✅ Frontend: `?filter=needs_follow_up` param filters AllLeads to overdue-only view
- ✅ Excludes demo leads from notifications

### Daily Nudge System (Mar 17, 2026)
- ✅ Morning nudge at 9 AM user-local: "You have {X} leads to follow up with today."
- ✅ Evening nudge at 6 PM user-local: "You still have {X} leads waiting for follow-up."
- ✅ Runs every 15 min, checks each user's timezone (stored in `users.timezone`)
- ✅ Skips if overdue count = 0; dedup per user per day per nudge type via `notification_log`
- ✅ Deep-links to `/app/leads?filter=needs_follow_up`
### Authentication
- ✅ Email/password registration and login with JWT
- ✅ Direct Google OAuth (using NudgeLead's own credentials)
- ✅ Session management with httpOnly cookies
- ✅ Production domain: nudgelead.com

### Daily Email Summaries (Resend Integration)
- ✅ Daily follow-up summary emails via Resend API
- ✅ AI-generated suggested messages for each lead
- ✅ HTML email template with NudgeLead branding
- ✅ Email logging for tracking
- ✅ Admin endpoints for triggering and monitoring
- ✅ Endpoints:
  - POST /api/email/trigger-daily-summaries - Trigger all daily emails
  - POST /api/email/send-daily-summary - Send to specific user
  - GET /api/email/logs - User's email history
  - GET /api/email/admin/logs - All logs (admin)

### Lead Management
- ✅ Create, read, update, delete leads
- ✅ Lead fields: first/last name, email, phone, notes, status, follow-up date, last contacted, situation, lead source
- ✅ Extended lead fields (Mar 19, 2026): lead_type (Buyer/Seller/Investor), price_range, timeline (ASAP/1-3mo/3-6mo/6+mo/Just browsing), motivation, last_interaction, lead_temperature (Hot/Warm/Cold)
- ✅ Auto-computed days_since_last_contact in API responses
- ✅ Status options: New, Nurturing, Active, Closed
- ✅ Situation: Actively looking, Looking soon (30–90 days), Just browsing, Past client / referral, Unknown
- ✅ Lead Source (optional): Zillow, Realtor.com, Referral, Open house, Website, Other

### Dashboard
- ✅ Bento grid layout with stats cards
- ✅ Overdue follow-ups section with urgency indicator
- ✅ Today's Nudges section
- ✅ Upcoming follow-ups section
- ✅ Empty state for new users
- ✅ "Contacted" one-click button on lead cards
- ✅ "Nudge" button (renamed from "Suggest") on lead cards

### AI Integration
- ✅ OpenAI GPT-5.2 via Emergent LLM key
- ✅ AI suggests follow-up reason + message
- ✅ Message type selector: Email / Text (SMS) / Phone Script
- ✅ Editable message output with inline copy button ("Copied!" feedback)
- ✅ AI suggestion history per lead
- ✅ Phone Script generates conversational talking points/bullet format

### Auto Follow-Up Timeline
- ✅ Auto-suggest follow-up date on lead creation based on situation
- ✅ Auto-suggest next follow-up date when marked as contacted
- ✅ Situation-based timing rules:
  - Actively looking: 1 day (new), 2 days (after contact)
  - Looking soon: 3 days (new), 7 days (after contact)
  - Just browsing: 7 days (new), 14 days (after contact)
  - Past client/referral: 14 days (new), 30 days (after contact)
  - Unknown: 3 days (new), 5 days (after contact)

### UI/UX
- ✅ Clean modern design following design guidelines
- ✅ Manrope + Public Sans typography
- ✅ Organic & Earthy color palette (Deep Forest Green, Terracotta accents)
- ✅ Mobile responsive with sidebar toggle
- ✅ Framer Motion animations


### Branding (Jan 31, 2026)
- ✅ Final NudgeLead logo applied (user-provided)
- ✅ Logo size increased 4x on landing page header (h-64/h-80)
- ✅ Logo size increased 4x on sidebar (h-40)
- ✅ Slogan: "The right message, at the right time."
- ✅ Subtitle: "AI-powered follow-ups that save time and close more deals."

### Conversion Landing Page (Feb 2, 2026)
- ✅ Complete redesign of landing page for SaaS conversion
- ✅ Hero section: "Get Hours Back Every Week — Without Losing Leads"
- ✅ Problem section: Mental overload, repetitive writing, bloated CRMs
- ✅ Solution section with mock dashboard preview
- ✅ How it works: 3-step process
- ✅ Dashboard positioning: "At-a-glance snapshot, not analytics tool"
- ✅ Features section: 6 time-saving features

### Stripe Trial Copy Update (Feb 12, 2026)
- ✅ Hero: "Never Miss a Lead Again — Try NudgeLead Free for 14 Days"
- ✅ Subheadline: "Only $29/month after your trial. Cancel anytime."
- ✅ CTA: "Start My Free Trial" with card required microcopy
- ✅ How It Works: Updated 3 steps for trial flow

### Mobile Homepage Conversion Fixes (Feb 15, 2026)
- ✅ Reduced hero section height on mobile (pt-20 pb-8) to reveal next section
- ✅ Added animated "See how it works" scroll indicator with bouncing chevron (mobile only)
- ✅ Updated Problem section background to warm beige (#F0EBE3) for better scroll visibility
- ✅ Rewrote hero headline: "Follow up with every lead. Close more deals."
- ✅ Simplified hero subtext: "NudgeLead tells you who to contact today and writes the message for you. Try it free."
- ✅ Shortened CTA text: "Start Free Trial" 
- ✅ Simplified microcopy: "No charge for 14 days. Cancel anytime."
- ✅ Pricing: "$29/month after your free trial ends" with benefit bullets
- ✅ FAQ Section: Credit card, after trial, cancellation policy questions
- ✅ Final CTA: "Start Free Trial – Cancel Anytime"
- ✅ Auth Modal: Updated copy emphasizing 14-day trial + $29/month
- ✅ Who it's for / Not for: Clear target audience definition
- ✅ Pricing section: Free trial, no credit card required
- ✅ Multiple CTAs throughout the page
- ✅ Mobile-first responsive design
- ✅ Auth modal with Sign Up as default tab
- ✅ Sticky navigation header

### AI Follow-Up Suggestion Reliability Fix (Feb 17, 2026)
- ✅ Backend: 15-second timeout on AI calls with asyncio.wait_for
- ✅ Backend: Try/catch block with proper exception handling for timeout and general errors
- ✅ Backend: Smart fallback calculation based on lead situation and notes keywords
- ✅ Backend: Structured JSON response with `success`, `fallback`, `days_until_follow_up`, `recommended_date`, `reason` fields
- ✅ Frontend: "AI-powered" green badge when AI succeeds
- ✅ Frontend: "Smart timing" amber badge when using fallback
- ✅ Frontend: Client-side fallback for network errors
- ✅ Frontend: Informative toast messages (no error toasts, just "Using smart timing" info)
- ✅ Frontend: Renamed label from "AI Follow-up Suggestion" to "Smart Follow-up Suggestion"
- ✅ Frontend: Changed button text from "Thinking..." to "Analyzing..."
- ✅ Testing: 100% pass rate on backend (10/10 tests) and frontend verification

### Snooze Feature for Follow-Ups (Feb 17, 2026)
- ✅ Backend: POST /api/leads/{lead_id}/snooze endpoint for easy snoozing by lead
- ✅ Backend: POST /api/follow-ups/{followup_id}/snooze endpoint for direct follow-up snooze
- ✅ Snooze options: 1 hour, 4 hours, Tomorrow morning (9 AM in user's timezone)
- ✅ Snooze preserves FIS score (no negative impact)
- ✅ Snooze tracks snooze count and snoozed_until timestamp
- ✅ Frontend: Snooze button (amber) appears only on leads with due today or overdue follow-ups
- ✅ Frontend: Dropdown menu with clock/calendar icons for each option
- ✅ Frontend: Success toast notification ("Follow-up snoozed for X")
- ✅ Testing: 100% pass rate on backend (11/11 tests) and frontend verification

### Admin Dashboard System (Feb 17, 2026)
- ✅ Database: Added `role` field to users collection (default: "user")
- ✅ Database: Existing users without role treated as "user" for backwards compatibility
- ✅ Backend: Created `/app/backend/routes/admin.py` with APIRouter (prefix="/admin", tags=["Admin"])
- ✅ Backend: `get_admin_user` dependency checks role and raises 403 if not admin
- ✅ Backend: GET /api/admin/stats returns total_users, active_users_7_days, total_leads
- ✅ Backend: GET /api/admin/users returns user list (user_id, email, created_at, last_login, timezone, role)
- ✅ Backend: Password hashes are NEVER exposed in admin responses
- ✅ Backend: Future-ready placeholder endpoints for stripe, fis, ai, emails metrics
- ✅ Frontend: /admin page with premium SaaS styling (stat cards + user table)
- ✅ Frontend: Non-admin users redirected to /dashboard with "Access denied" toast
- ✅ Frontend: Admin link in Sidebar only visible to users with role="admin"
- ✅ Auth: UserResponse model updated to include role field
- ✅ Auth: last_login tracking added to login flow
- ✅ Testing: 100% pass rate - 19/19 backend tests, all frontend flows verified

### Deep-Link Communication Buttons (Feb 19, 2026)
- ✅ "Open in Email App" button for email tone suggestions (`mailto:` deep-link)
- ✅ "Open in Text App" button for SMS tone suggestions (`sms:` deep-link)
- ✅ Pre-fills recipient (email/phone), subject (for email), and message body
- ✅ Buttons conditionally render based on selected message type
- ✅ Disabled state with tooltip when lead has no email/phone
- ✅ Phone number sanitization (strips non-numeric except "+")
- ✅ Cross-device SMS format compatibility
- ✅ Bug fix: Changed condition from `tone === "text"` to `tone === "sms"` to match dropdown value
- ✅ **Copy Email button**: Icon button next to "Open in Email App" - copies email to clipboard for WhatsApp/other apps
- ✅ **Copy Phone button**: Icon button next to "Open in Text App" - copies phone number to clipboard for WhatsApp/other apps
- ✅ Tooltip shows actual email/phone when hovering copy buttons
- ✅ Visual feedback: checkmark icon + toast notification on successful copy
- ✅ Testing: Verified via screenshot - both buttons appear and function correctly

### Google OAuth Redirect Fix (Feb 19, 2026)
- ✅ Fixed: Google OAuth was redirecting directly to `/dashboard` with cookie, which caused auth check failures
- ✅ Solution: Changed redirect to use `/#session_id=XXX` pattern so frontend `AuthCallback` component handles it
- ✅ Updated `/api/auth/session` endpoint to handle both Emergent Auth sessions AND direct Google OAuth sessions (distinguished by `sess_` prefix)
- ✅ Cookie domain handling for both nudgelead.com and preview environments
- ✅ Proper session validation with expiry checking
- ✅ Fixed redirect URL calculation to use `host` header instead of `referer` (which contained Google URLs)

### Auto-Confirm Follow-Up System (Feb 20, 2026)
- ✅ **Automatic follow-up confirmation**: When user clicks "Open in Email", "Open in Text", or "Copy Message"
- ✅ **AI-powered next follow-up scheduling**: Uses GPT-5.2 to recommend optimal next follow-up date based on lead situation, message type, and engagement history
- ✅ **Fallback scheduling**: Rule-based timing when AI is unavailable
- ✅ **Message type timing**: SMS = faster follow-up (2-4 days), Email = moderate (3-7 days)
- ✅ **Toast with Undo**: 6-second toast showing "Follow-up logged. Next touch: [date]" with Undo button
- ✅ **Full undo functionality**: Restores all previous state (last_contacted, follow_up_date, follow_up_count, contact_status)
- ✅ **10-second undo window**: Changes persist automatically after window expires
- ✅ **2-second debounce**: Prevents rapid clicks from creating duplicate entries
- ✅ **Activity logging**: Tracks followup_sent and followup_undo events
- ✅ **Analytics events**: Tracks auto_followup_logged and auto_followup_undo for analytics
- ✅ **FIS score updates**: Triggers Follow-Up Intelligence Score recalculation
- ✅ **Dashboard refresh**: Automatically refreshes lead data after confirmation
- ✅ **Backend endpoints**:
  - `POST /api/leads/{lead_id}/auto-confirm-followup`
  - `POST /api/leads/{lead_id}/undo-followup`
- ✅ **Collections created**: `activity_logs`, `analytics_events`

### Momentum Mode (Feb 20, 2026)
- ✅ **MomentumCard component**: Displays at top of dashboard with follow-up count, estimated time, and "Start Session" button
- ✅ **Clear state UI**: Shows "You're clear for today. Momentum maintained." when no follow-ups due
- ✅ **Overdue badge**: Visual indicator when overdue leads exist
- ✅ **MomentumSession component**: Full-screen focus mode for completing follow-ups
- ✅ **One lead at a time**: Shows lead info, AI reasoning, AI-generated message, action buttons
- ✅ **Progress indicator**: "1 of 3" with animated progress bar
- ✅ **Auto-advance**: Moves to next lead automatically after action
- ✅ **Skip option**: Allows skipping leads
- ✅ **Completion screen**: "Momentum built! X follow-ups completed"
- ✅ **Estimated time**: 90 seconds per follow-up (displayed in mins)
- ✅ **Priority sorting**: Overdue first, then action needed, then today
- ✅ **Encouraging UX**: No guilt language, positive messaging
- ✅ **Email integration**: Daily email updated with Momentum format
  - Subject: "X Follow-Ups Today (Y Minutes)"
  - "Start Session" button links to dashboard
  - "Open in Email" / "Open in Text" buttons for each lead
- ✅ **Analytics tracking**:
  - `momentum_session_started`
  - `momentum_followup_completed`
  - `momentum_session_completed` (with duration)
- ✅ **Backend endpoints**:
  - `GET /api/momentum/session`
  - `POST /api/momentum/start`
  - `POST /api/momentum/followup-completed`
  - `POST /api/momentum/complete`

### Edit/Delete Lead Button Fix (Feb 20, 2026)
- ✅ Fixed: Edit and Delete buttons on lead cards were non-functional
- ✅ Root cause: `onEdit` and `onDelete` props were not passed to `LeadCard` in `AllLeads.jsx`
- ✅ Solution: Added `onEdit={handleEditLead}`, `onDelete={handleDeleteLead}`, and `onRefresh={fetchLeads}` props
- ✅ Dashboard.jsx: Already had correct props for all LeadCard instances
- ✅ Verified: Edit modal opens with lead data, Delete triggers confirmation flow

### Pre-Generated Follow-Up Drafts (Feb 20, 2026)
- ✅ **Draft pre-generation**: Generates email, text, and phone script versions when follow-up is scheduled
- ✅ **Lead schema updated**: Added `next_email_draft`, `next_text_draft`, `next_phone_script`, `draft_generated_at`, `draft_reason`, `last_sent_message`
- ✅ **Format toggle UI**: Clean [Email] [Text] [Phone Script] toggle buttons (no dropdown)
- ✅ **Instant loading**: Drafts load immediately - no AI wait at execution time
- ✅ **Smart refresh**: Regenerates if drafts are >72 hours old or missing
- ✅ **Default to Email**: Most common format, loaded by default
- ✅ **Seamless format switching**: Click to switch, message updates instantly
- ✅ **AI-powered generation**: Uses GPT-5.2 for contextual drafts with fallback
- ✅ **Draft context**: Each format tailored (email = professional, text = concise, phone = conversational)
- ✅ **Auto-confirm integration**: Pre-generates next drafts after auto-confirm
- ✅ **Momentum Mode integration**: Leads come with pre-generated drafts, no AI delay between leads
- ✅ **Analytics tracking**:
  - `draft_pregenerated` (trigger: scheduled, on_demand, manual_refresh)
  - `draft_format_switched` (from_format, to_format)
- ✅ **Backend endpoints**:
  - `GET /api/leads/{lead_id}/drafts` - Get/generate drafts
  - `POST /api/leads/{lead_id}/drafts/refresh` - Force regenerate
  - `POST /api/leads/{lead_id}/drafts/track-format-switch` - Analytics

### Email Follow-Up Page Flow (Feb 20, 2026)
- ✅ **New /follow-up page**: Dedicated page for sending follow-ups from daily emails
- ✅ **Deep-link from emails**: Daily emails now link to `/follow-up?leadId=X&type=email` instead of mailto/sms
- ✅ **Instant message loading**: AI messages pre-generated during daily email job, stored in `email_followup_drafts` collection
- ✅ **Zero loading delay**: No AI generation on page load - messages already exist
- ✅ **Lead info display**: Shows lead name, context, situation, FIS score badge
- ✅ **"Why Now" section**: AI-generated reason for why this follow-up is timely
- ✅ **Email/Text toggle**: Switch between formats with instant message update
- ✅ **Editable message box**: Edit AI-generated message before sending
- ✅ **Character count**: Shows X/160 for text mode (SMS limit)
- ✅ **Regenerate button**: Generate new AI message on demand
- ✅ **Primary action buttons**:
  - Email mode: "Open in Email App" (mailto: link with pre-filled content)
  - Text mode: "Open in Messages" (sms: link with pre-filled content)
- ✅ **Secondary actions**: "Copy to Clipboard", "Mark as Sent"
- ✅ **Mark as Sent UX**:
  - Updates follow-up as completed
  - Schedules next follow-up automatically
  - Shows success animation: "Nice. Momentum builds consistency."
  - Redirects to dashboard after 2.5 seconds
- ✅ **Analytics tracking**: page_loaded, regenerate_clicked, message_edited, copy_clicked, open_email_clicked, open_text_clicked, mark_sent
- ✅ **Backend endpoints**:
  - `GET /api/follow-up?leadId=X&type=email` - Get pre-generated draft
  - `POST /api/follow-up/{draft_id}/regenerate` - Regenerate AI message
  - `POST /api/follow-up/{draft_id}/mark-sent` - Complete follow-up
  - `POST /api/follow-up/{draft_id}/track` - Track user events
- ✅ **Email generation updated**: Daily emails now pre-generate full drafts and link to /follow-up page

## Prioritized Backlog

### P0 (Critical) - Done
All core features implemented

### Landing Page Redesign (Feb 20, 2026)
- ✅ **Revenue-focused positioning**: "Your competition is following up. Are you?"
- ✅ **Income-driven messaging**: Focus on losing income, not leads
- ✅ **Hidden Income Leak section**: 10-20% missed follow-ups = thousands lost
- ✅ **CRM comparison**: "CRMs organize deals. They don't ensure execution."
- ✅ **Momentum Session showcase**: Daily revenue engine explanation
- ✅ **3 ways to grow income**: Close rate, pipeline velocity messaging
- ✅ **Follow-up without hesitation**: Send/Edit/Regenerate actions
- ✅ **Phone follow-up scripts**: Support for call-based follow-ups
- ✅ **FIS Score section**: "What gets measured improves" with Elite Operator
- ✅ **Real ROI calculator**: +1 appointment/month, +1 deal/quarter
- ✅ **Built for income-dependent operators**: Target audience list
- ✅ **FAQ accordion**: 5 key questions with expandable answers
- ✅ **14-day offer section**: Full feature list with pricing
- ✅ **Final CTA**: "The fortune is in the follow-up"
- ✅ **Mock dashboard screenshots**: Momentum Session, FIS Score, AI message preview
- ✅ **Clean SaaS design**: Strong whitespace, bold headers, clear CTAs

### Phone Script AI Enhancement (Feb 20, 2026)
- ✅ **7-section format**: Opening, Context, Engagement, Value, Next Step, Objections, Voicemail
- ✅ **Confident tone**: Direct, warm but efficient, assumptive close
- ✅ **Objection handling**: 3 quick responses (busy, thinking, consulting)
- ✅ **Voicemail version**: Auto-generated short, direct voicemail script
- ✅ **Tone adjustments**: Stale leads = more urgent, New leads = more consultative
- ✅ **Banned phrases**: No "just checking in", no over-apologizing
- ✅ **Sales-driven**: Top 10% performer tone, not generic customer service
- ✅ **Context-aware**: References specific notes, situation, last message
- ✅ **Fallback scripts**: Quality fallbacks when AI unavailable

### Improved Email/Text Generation (Feb 21, 2026)
- ✅ **Separate email subject**: AI generates `email_subject` as distinct field (3-8 words)
- ✅ **Subject line rules**: No spammy language, no ALL CAPS, curiosity-driven
- ✅ **Good subject examples**: "Still planning to move?", "Quick question about your timeline"
- ✅ **Email body rules**: Starts with greeting, 3-6 sentences, ends with soft CTA question
- ✅ **Text message limits**: Under 90 words, casual but professional
- ✅ **Tone enforcement**: Human, confident, never desperate
- ✅ **Banned language**: No "just checking in", no fluff
- ✅ **Frontend updates**:
  - ✅ AIModal.jsx: Editable Subject Line input for email format
  - ✅ FollowUp.jsx: Subject input with "SUBJECT" label for email mode
  - ✅ Both: Subject used in mailto: links
- ✅ **Backend API updates**:
  - ✅ `GET /api/leads/{lead_id}/drafts`: Returns `email_subject`
  - ✅ `POST /api/leads/{lead_id}/drafts/refresh`: Returns `email_subject`
  - ✅ `GET /api/follow-up`: Returns `ai_email_subject`
  - ✅ `POST /api/follow-up/{draft_id}/regenerate`: Returns `ai_email_subject`
- ✅ **Testing**: 100% pass rate (13/13 backend tests + frontend verification)

### Gmail Integration UI (Feb 20, 2026)
- ✅ **Settings page**: "Coming Soon" banner with descriptive text
- ✅ **Connect to Gmail button**: Replaced with informational banner
- ✅ **Future functionality**: Send via Gmail, track opens/responses

### Stripe Payment Integration (Feb 25, 2026)
- ✅ **Backend routes**: `/api/stripe/` prefix with checkout, signup-checkout, status, cancel, plans endpoints
- ✅ **Signup + Checkout flow**: New users signup → Stripe checkout → Account activated after payment
- ✅ **Existing user flow**: Login → Stripe checkout → Subscription activated
- ✅ **Live Stripe keys**: Configured with user's live Stripe API keys
- ✅ **Subscription tracking**: MongoDB collections for `subscriptions` and `payment_transactions`
- ✅ **Webhook handling**: `/api/webhook/stripe` for Stripe events
- ✅ **Frontend pages**:
  - ✅ `/pricing` - New User / Existing User tabs with forms
  - ✅ `/subscription/success` - Payment confirmation with status polling
  - ✅ `/subscription/cancel` - Cancellation message with retry option
- ✅ **Landing page CTAs**: All redirect to `/pricing` (subscription required)
- ✅ **Security**: Backend-defined prices, pending user status until payment
- ✅ **Testing**: 100% pass rate (9/9 backend tests + all UI flows)

### First-Time User Onboarding Demo (Mar 7, 2026)
- ✅ **Onboarding Welcome Screen**: Shows for new users with 0 leads
- ✅ **Start Demo Button**: Creates 3 demo leads (Sarah Johnson, Mike Reynolds, Lisa Martinez)
- ✅ **Demo Leads**: Marked with `is_demo: true` and `lead_id` starting with `demo_`
- ✅ **Example Lead Badge**: Purple badge with sparkle icon on demo leads in LeadCard
- ✅ **Demo Momentum Session**: Shows "DEMO MOMENTUM SESSION" header and DemoSessionHeader component
- ✅ **Demo Completion Modal**: Appears after completing momentum session with demo leads
- ✅ **Skip Option**: Removes demo leads and opens Add Lead modal
- ✅ **Reminder Banner**: Shows if demo started but not completed
- ✅ **Auto-Cleanup**: Demo leads automatically deleted when first real lead is added
- ✅ **Onboarding Status Tracking**: User flags for `onboarding_started`, `onboarding_completed`, `demo_session_completed`
- ✅ **Backend Endpoints**:
  - ✅ `GET /api/onboarding/status` - Check onboarding state
  - ✅ `POST /api/onboarding/create-demo-leads` - Create 3 demo leads
  - ✅ `POST /api/onboarding/complete-demo-session` - Mark demo session complete
  - ✅ `POST /api/onboarding/skip` - Skip onboarding, remove demo leads
- ✅ **Testing**: 100% pass rate (12/12 backend tests + frontend verification)

### Analytics Dashboard (Mar 20, 2026)
- ✅ **Admin-only Analytics Dashboard**: New /app/analytics route for admins
- ✅ **KPI Cards**: Unique visitors, page views, trial clicks, signups, conversion rate
- ✅ **Conversion Funnel**: Visual funnel showing Visitor → Start Trial → Signup with step conversion rates
- ✅ **Traffic Sources**: Bar chart showing Direct, Organic, Social, Referral breakdown with percentages
- ✅ **Device Breakdown**: Shows Desktop/Mobile/Tablet distribution with icons
- ✅ **Browser Breakdown**: Top 5 browsers with visit counts
- ✅ **Top Locations**: Geographic breakdown with city/state and visit counts
- ✅ **Daily Page Views**: Bar chart showing page views over selected period
- ✅ **Date Range Selector**: Today, Last 7 days, Last 14 days, Last 30 days
- ✅ **Email Report Button**: Sends analytics summary to admin's email
- ✅ **Refresh Button**: Refreshes data without page reload
- ✅ **Sidebar Integration**: Analytics link appears only for admin users
- ✅ **Access Control**: Non-admin users redirected with toast message, API returns 403
- ✅ **Responsive Design**: Works on desktop and mobile
- ✅ **Backend API**: GET /api/analytics/summary returns all analytics data
- ✅ **Backend API**: POST /api/analytics/send-report sends email report
- ✅ **Testing**: 100% pass rate (13/13 backend tests + all frontend components)

### Subscription Management in Settings (Mar 20, 2026)
- ✅ **Subscription Section**: New section in Settings page showing subscription status
- ✅ **Plan Details**: Shows plan name (NudgeLead Pro) and price ($29.00/month)
- ✅ **Status Badges**: Dynamic badges for trialing, active, past_due, canceled, canceling
- ✅ **Trial End Date**: Shows trial end date for trialing subscriptions
- ✅ **Next Billing Date**: Shows next billing date for active subscriptions
- ✅ **Cancel Subscription Button**: Opens confirmation dialog with feature list they'll lose
- ✅ **Confirmation Dialog**: AlertDialog with "Keep Subscription" / "Yes, Cancel" options
- ✅ **Reactivate Button**: Appears when subscription is set to cancel at period end
- ✅ **Cancel at Period End**: Subscription remains active until end of billing period
- ✅ **Cancellation Warning**: Shows yellow banner with access end date when canceling
- ✅ **No Subscription State**: Shows "View Plans" button for users without subscription
- ✅ **Testing**: UI verified via screenshot, API endpoints confirmed working

### Stripe Customer Portal Integration (Mar 21, 2026)
- ✅ **Manage Billing Button**: Opens Stripe Customer Portal for self-service management
- ✅ **Portal Capabilities**: Users can cancel subscription, update payment methods, view billing history
- ✅ **Backend Endpoint**: `POST /api/stripe/portal` creates Stripe billing_portal.Session
- ✅ **Stripe Customer ID Lookup**: Checks both user record and subscriptions collection
- ✅ **Return URL**: Dynamically determined from request origin, defaults to nudgelead.com for production
- ✅ **Error Handling**: Clear error messages when no billing account found
- ✅ **Frontend Integration**: Button in Settings page subscription section
- ✅ **Loading State**: Shows spinner while opening portal
- ✅ **Production Ready**: Defaults to nudgelead.com return URL for live deployment

### Stripe Error Alerting System (Mar 20, 2026)
- ✅ **Automatic Email Alerts**: Sends email to admin when Stripe checkout fails
- ✅ **Alert Triggers**: Stripe init failures, user creation errors, customer creation failures, checkout session errors
- ✅ **Error Details**: Includes error type, stack trace, user email, origin URL, Stripe key prefix
- ✅ **Environment Context**: Shows which environment (production/preview) the error occurred in
- ✅ **Timestamp**: UTC timestamp for each error
- ✅ **Admin Email**: Configurable via ADMIN_ALERT_EMAIL env variable
- ✅ **Uses Resend**: Integrated with existing email infrastructure

### Welcome Email (Mar 20, 2026)
- ✅ **Automatic Welcome Email**: Sends when user completes signup/payment via Stripe webhook
- ✅ **Personal Tone**: From "Nathan from NudgeLead" with founder's signature
- ✅ **Key Message**: "Most leads go cold because the follow-up wasn't strong enough"
- ✅ **Value Proposition**: The right message, at the right time, with a reason they'll respond
- ✅ **Quick Start Guide**: 3-step onboarding (Add lead → Generate Follow-Up → Send)
- ✅ **Comparison Block**: "Just checking in" vs "Messages that actually get replies"
- ✅ **CTA Button**: "Add Your First Lead →" linking to /app/leads
- ✅ **Same Style**: Matches daily momentum email template design
- ✅ **Test Endpoint**: POST /api/email/send-welcome for manual testing
- ✅ **Email Logging**: Logged to email_logs collection with type "welcome"

### Real Estate Agent Landing Page (Mar 7, 2026)
- ✅ **URL**: `/real-estate` - Dedicated landing page for real estate agents
- ✅ **Target Audience**: Agents who buy paid leads (Zillow, Realtor.com, Facebook, Google ads)
- ✅ **Emotional Drivers**: Lost commissions, wasted lead spend, leads slipping through cracks
- ✅ **Hero Section**: "Stop Losing Commissions Because a Lead Slipped Through the Cracks"
- ✅ **Problem Section**: Dark theme highlighting expensive leads and missed follow-ups
- ✅ **Solution Section**: Benefits with generated product mockup
- ✅ **How It Works**: 4-step visual process (Add lead → Auto-schedule → Get reminded → Close deals)
- ✅ **Today's Follow-Ups Mockup**: Custom UI showing example leads with actions
- ✅ **Mobile Notification Mockup**: Generated iPhone notification screenshot
- ✅ **ROI Calculator**: $348/year cost vs $7,500+ commission = 20x return
- ✅ **Value Proposition**: "You Probably Don't Need More Leads"
- ✅ **Trust Section**: Lead source badges (Zillow, Realtor.com, Facebook, Google PPC, Open house, Referrals)
- ✅ **Pricing Section**: 14-day free trial, then $29/month with feature list
- ✅ **Final CTA**: "Don't Let Another Lead Go Cold" with terracotta accent button
- ✅ **Design**: Modern SaaS style (Stripe/Linear inspired), clean layout, strong typography
- ✅ **Mobile Responsive**: Fully responsive on all device sizes
- ✅ **Generated Images**: Dashboard overview, follow-up list, mobile notification, add lead form

### P1 (High Priority) - Future
- [ ] Gmail Integration Frontend: Connect to Gmail button + Send via Gmail
- [ ] AI Suggestion History: Past suggestions per lead
- [ ] Push notifications/email reminders for follow-ups

### P2 (Medium Priority) - Future
- [ ] Calendar integration (Google Calendar)
- [ ] Email integration (send directly from app)
- [ ] Team accounts with shared leads
- [ ] Lead import from CSV/other CRMs

### P3 (Nice to Have) - Future
- [ ] Custom follow-up templates
- [ ] Voice notes on leads
- [ ] Mobile app

## Tech Stack
- **Frontend**: React + Tailwind CSS + Framer Motion + Shadcn UI
- **Backend**: FastAPI + Motor (async MongoDB)
- **Database**: MongoDB
- **AI**: OpenAI GPT-5.2 via Emergent LLM key
- **Auth**: JWT + Emergent Google OAuth

## API Endpoints
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/session` - Process Google OAuth session
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout
- `GET /api/leads` - Get all leads
- `GET /api/leads/dashboard` - Get dashboard data
- `POST /api/leads` - Create lead
- `GET /api/leads/:id` - Get lead
- `PUT /api/leads/:id` - Update lead
- `DELETE /api/leads/:id` - Delete lead
- `POST /api/ai/suggest` - Generate AI follow-up
- `POST /api/ai/generate-followups` - Generate 3 AI text message options (Opportunity, Insight, Soft CTA)
- `GET /api/ai/history/:leadId` - Get suggestion history
- `GET /api/onboarding/status` - Check user's onboarding state
- `POST /api/onboarding/create-demo-leads` - Create demo leads for onboarding
- `POST /api/onboarding/complete-demo-session` - Mark demo session as complete
- `POST /api/onboarding/skip` - Skip onboarding and remove demo leads
- `GET /api/analytics/summary` - Get analytics dashboard data (admin only)
- `POST /api/analytics/send-report` - Send analytics report email (admin only)
- `POST /api/analytics/event` - Track frontend analytics event
- `GET /api/analytics/events` - Query analytics events (admin only)
