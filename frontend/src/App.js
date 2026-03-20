import { useState, useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { Landing } from "@/pages/Landing";
import { Dashboard } from "@/pages/Dashboard";
import { AllLeads } from "@/pages/AllLeads";
import { LeadDetail } from "@/pages/LeadDetail";
import { Settings } from "@/pages/Settings";
import { Templates } from "@/pages/Templates";
import { Admin } from "@/pages/Admin";
import { AnalyticsDashboard } from "@/pages/AnalyticsDashboard";
import { FollowUp } from "@/pages/FollowUp";
import { RealEstateLanding } from "@/pages/RealEstateLanding";
import Privacy from "@/pages/Privacy";
import Terms from "@/pages/Terms";
import PricingPage from "@/pages/PricingPage";
import SubscriptionSuccess from "@/pages/SubscriptionSuccess";
import SubscriptionCancel from "@/pages/SubscriptionCancel";
import { AuthCallback } from "@/components/AuthCallback";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { trackPageView } from "@/lib/analytics";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH

function AppRouter() {
  const location = useLocation();
  
  // Track page views on every route change
  useEffect(() => {
    trackPageView();
  }, [location.pathname]);

  // Register service worker when user reaches /app routes
  useEffect(() => {
    if (location.pathname.startsWith('/app')) {
      registerSW();
    }
  }, [location.pathname]);

  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }
  
  return (
    <>
    <Routes>
      {/* Marketing / public routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/real-estate" element={<RealEstateLanding />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/pricing" element={<PricingPage />} />

      {/* App routes – all SaaS functionality lives under /app */}
      <Route path="/app/dashboard" element={
        <ProtectedRoute>
          <Dashboard />
        </ProtectedRoute>
      } />
      <Route path="/app/leads" element={
        <ProtectedRoute>
          <AllLeads />
        </ProtectedRoute>
      } />
      <Route path="/app/leads/:leadId" element={
        <ProtectedRoute>
          <LeadDetail />
        </ProtectedRoute>
      } />
      <Route path="/app/settings" element={
        <ProtectedRoute>
          <Settings />
        </ProtectedRoute>
      } />
      <Route path="/app/templates" element={
        <ProtectedRoute>
          <Templates />
        </ProtectedRoute>
      } />
      <Route path="/app/admin" element={
        <ProtectedRoute>
          <Admin />
        </ProtectedRoute>
      } />
      <Route path="/app/analytics" element={
        <ProtectedRoute>
          <AnalyticsDashboard />
        </ProtectedRoute>
      } />
      <Route path="/app/follow-up" element={
        <ProtectedRoute>
          <FollowUp />
        </ProtectedRoute>
      } />
      <Route path="/app/subscription/success" element={
        <ProtectedRoute>
          <SubscriptionSuccess />
        </ProtectedRoute>
      } />
      <Route path="/app/subscription/cancel" element={<SubscriptionCancel />} />

      {/* Legacy redirects – send old paths to new /app paths */}
      <Route path="/dashboard" element={<Navigate to="/app/dashboard" replace />} />
      <Route path="/leads" element={<Navigate to="/app/leads" replace />} />
      <Route path="/leads/:leadId" element={<Navigate to="/app/leads/:leadId" replace />} />
      <Route path="/settings" element={<Navigate to="/app/settings" replace />} />
      <Route path="/templates" element={<Navigate to="/app/templates" replace />} />
      <Route path="/admin" element={<Navigate to="/app/admin" replace />} />
      <Route path="/analytics" element={<Navigate to="/app/analytics" replace />} />
      <Route path="/follow-up" element={<Navigate to="/app/follow-up" replace />} />
      <Route path="/subscription/success" element={<Navigate to="/app/subscription/success" replace />} />
      <Route path="/subscription/cancel" element={<Navigate to="/app/subscription/cancel" replace />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {/* Prompts – only visible on /app routes */}
    {location.pathname.startsWith('/app') && <PwaInstallPrompt />}
    </>
  );
}

// Register PWA service worker for /app routes
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/app/' }).catch(() => {});
  }
}

function App() {
  return (
    <div className="App min-h-screen bg-[#FAFAF9]">
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
