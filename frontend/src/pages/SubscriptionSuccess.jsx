import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2, ArrowRight, PartyPopper } from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL;

const SubscriptionSuccess = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState("checking"); // checking, success, error
  const [subscriptionData, setSubscriptionData] = useState(null);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (sessionId) {
      pollPaymentStatus(sessionId);
    } else {
      setStatus("error");
    }
  }, [searchParams]);

  const pollPaymentStatus = async (sessionId, attempts = 0) => {
    const maxAttempts = 15;
    const pollInterval = 2000;

    if (attempts >= maxAttempts) {
      setStatus("error");
      toast.error("Payment verification timed out. Please contact support.");
      return;
    }

    try {
      const response = await axios.get(`${API}/api/stripe/checkout/status/${sessionId}`, {
        withCredentials: true
      });

      if (response.data.payment_status === "paid") {
        setStatus("success");
        setSubscriptionData(response.data);
        toast.success("Welcome to NudgeLead Pro!");
        
        // Auto-login if user data returned (from signup flow)
        if (response.data.user) {
          // Small delay to show success state, then redirect
          setTimeout(() => {
            navigate("/app/dashboard", { replace: true });
          }, 2000);
        }
        return;
      } else if (response.data.status === "expired") {
        setStatus("error");
        toast.error("Payment session expired.");
        return;
      }

      // Continue polling
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), pollInterval);
    } catch (error) {
      console.error("Error checking payment status:", error);
      // Continue polling on error
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), pollInterval);
    }
  };

  if (status === "checking") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md"
        >
          <Loader2 className="w-12 h-12 text-[#0F4C3A] animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-[#1C1917] mb-2">
            Confirming your subscription...
          </h2>
          <p className="text-[#57534E]">
            Please wait while we activate your account.
          </p>
        </motion.div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md"
        >
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">😕</span>
          </div>
          <h2 className="text-xl font-semibold text-[#1C1917] mb-2">
            Something went wrong
          </h2>
          <p className="text-[#57534E] mb-6">
            We couldn't verify your payment. If you were charged, please contact support.
          </p>
          <div className="flex flex-col gap-3">
            <Button
              onClick={() => navigate("/pricing")}
              className="bg-[#0F4C3A] hover:bg-[#0a3328]"
            >
              Try Again
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate("/app/dashboard")}
            >
              Go to Dashboard
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Success state
  const trialEnds = subscriptionData?.trial_ends_at
    ? new Date(subscriptionData.trial_ends_at).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric"
      })
    : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0F4C3A]/5 to-stone-100 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", damping: 20 }}
        className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md"
      >
        {/* Celebration Animation */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", damping: 10 }}
          className="w-20 h-20 bg-[#0F4C3A]/10 rounded-full flex items-center justify-center mx-auto mb-6"
        >
          <PartyPopper className="w-10 h-10 text-[#0F4C3A]" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h1 className="text-2xl font-bold text-[#1C1917] mb-2">
            Welcome to NudgeLead Pro!
          </h1>
          <p className="text-[#57534E] mb-6">
            Your 14-day free trial has started. You have full access to all features.
          </p>

          {trialEnds && (
            <div className="bg-stone-50 rounded-lg p-4 mb-6">
              <p className="text-sm text-[#57534E]">Your trial ends on</p>
              <p className="text-lg font-semibold text-[#1C1917]">{trialEnds}</p>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-left">
              <CheckCircle className="w-5 h-5 text-[#0F4C3A]" />
              <span className="text-[#1C1917]">Unlimited AI follow-up suggestions</span>
            </div>
            <div className="flex items-center gap-2 text-left">
              <CheckCircle className="w-5 h-5 text-[#0F4C3A]" />
              <span className="text-[#1C1917]">Daily email summaries</span>
            </div>
            <div className="flex items-center gap-2 text-left">
              <CheckCircle className="w-5 h-5 text-[#0F4C3A]" />
              <span className="text-[#1C1917]">Phone scripts & Momentum Mode</span>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-8"
        >
          <Button
            onClick={() => navigate("/dashboard")}
            className="w-full h-12 bg-[#0F4C3A] hover:bg-[#0a3328] text-lg"
            data-testid="go-to-dashboard-btn"
          >
            Start Using NudgeLead
            <ArrowRight className="w-5 h-5 ml-2" />
          </Button>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default SubscriptionSuccess;
