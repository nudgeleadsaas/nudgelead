import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ONESIGNAL_APP_ID = "e1ca0094-2ea2-48b6-a3c4-962ef15385a8";

function initOneSignal(user) {
  if (typeof window === "undefined") return;
  // Ensure SDK script is loaded (covers SPA navigation from / to /app)
  if (!document.querySelector('script[src*="OneSignalSDK"]')) {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    const s = document.createElement("script");
    s.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
    s.defer = true;
    document.head.appendChild(s);
  }
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.__oneSignalInited = true;
  window.OneSignalDeferred.push(async function (OneSignal) {
    await OneSignal.init({
      appId: ONESIGNAL_APP_ID,
      notifyButton: { enable: false },
      promptOptions: {
        slidedown: {
          prompts: [
            {
              type: "push",
              autoPrompt: true,
              text: {
                actionMessage: "Get notified exactly when it's time to follow up with your leads.",
                acceptButton: "Allow",
                cancelButton: "Not now",
              },
              delay: { pageViews: 1, timeDelay: 5 },
            },
          ],
        },
      },
    });
    if (user?.user_id) {
      await OneSignal.login(user.user_id);
    }
  });
}

export const ProtectedRoute = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(location.state?.user ? true : null);
  const [user, setUser] = useState(location.state?.user || null);

  useEffect(() => {
    // If user data passed from AuthCallback, skip auth check
    if (location.state?.user) {
      setIsAuthenticated(true);
      setUser(location.state.user);
      return;
    }

    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, {
          withCredentials: true
        });
        
        if (!response.data?.user_id) {
          throw new Error('Not authenticated');
        }
        
        setIsAuthenticated(true);
        setUser(response.data);
      } catch (error) {
        setIsAuthenticated(false);
        navigate("/", { replace: true });
      }
    };

    checkAuth();
  }, [location.state, navigate]);

  // Initialize OneSignal once after authentication
  useEffect(() => {
    if (isAuthenticated && user && !window.__oneSignalInited) {
      initOneSignal(user);
    }
  }, [isAuthenticated, user]);

  // Loading state
  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#0F4C3A] flex items-center justify-center mx-auto animate-pulse">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" />
            </svg>
          </div>
          <p className="text-[#57534E] font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated) {
    return null;
  }

  // Pass user to children
  return typeof children === 'function' ? children({ user }) : children;
};

export default ProtectedRoute;
