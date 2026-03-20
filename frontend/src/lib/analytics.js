import axios from "axios";
import { v4 as uuidv4 } from "uuid";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Session ID persists per browser tab session
const SESSION_KEY = "nl_session_id";
function getSessionId() {
  let sid = sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = uuidv4();
    sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

// Parse UTM params once on load
function getUtmParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get("utm_source") || undefined,
    utm_medium: params.get("utm_medium") || undefined,
    utm_campaign: params.get("utm_campaign") || undefined,
  };
}

const utmParams = getUtmParams();

// Fire-and-forget event sender
function sendEvent(event_type, extra = {}) {
  const payload = {
    event_type,
    session_id: getSessionId(),
    page_url: window.location.href,
    referrer: document.referrer || undefined,
    ...utmParams,
    ...extra,
  };
  axios.post(`${API}/analytics/event`, payload, { withCredentials: true }).catch(() => {});
}

// ─── Public API ───

export function trackPageView() {
  sendEvent("page_view");
}

export function trackButtonClick(label) {
  sendEvent("button_click", { metadata: { label } });
}

export function trackStartTrial() {
  sendEvent("start_trial", { metadata: { label: "Start Trial" } });
}

export function trackSignup() {
  sendEvent("signup");
}
