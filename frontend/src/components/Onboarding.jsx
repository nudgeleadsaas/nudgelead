import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Play,
  Clock,
  CheckCircle2,
  ArrowRight,
  Users,
  Zap,
  Target,
  PartyPopper,
  Plus,
  X
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL;

export const OnboardingWelcome = ({ onStartDemo, onSkip, isLoading }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto"
    >
      <div className="bg-white rounded-2xl border border-stone-200 shadow-lg overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b52] p-8 text-white text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4"
          >
            <Sparkles className="w-8 h-8" />
          </motion.div>
          <h1 className="text-2xl font-bold mb-2">Welcome to NudgeLead!</h1>
          <p className="text-white/80">
            Let's show you how to protect your leads from going cold.
          </p>
        </div>

        {/* Content */}
        <div className="p-8">
          <div className="text-center mb-8">
            <h2 className="text-xl font-semibold text-[#1C1917] mb-2">
              Try a 2-Minute Demo
            </h2>
            <p className="text-[#57534E]">
              We've created 3 sample leads to show you how NudgeLead helps you stay on top of follow-ups.
            </p>
          </div>

          {/* What you'll see */}
          <div className="space-y-4 mb-8">
            <div className="flex items-start gap-4 p-4 bg-stone-50 rounded-xl">
              <div className="w-10 h-10 bg-[#0F4C3A]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <Users className="w-5 h-5 text-[#0F4C3A]" />
              </div>
              <div>
                <h3 className="font-medium text-[#1C1917]">Sample Leads</h3>
                <p className="text-sm text-[#57534E]">
                  See leads at different stages — some at risk of going cold.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-stone-50 rounded-xl">
              <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Zap className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-medium text-[#1C1917]">Momentum Session</h3>
                <p className="text-sm text-[#57534E]">
                  Complete a quick session to see AI-powered follow-up suggestions.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-stone-50 rounded-xl">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Target className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h3 className="font-medium text-[#1C1917]">Then Add Your Leads</h3>
                <p className="text-sm text-[#57534E]">
                  After the demo, add your real leads and let NudgeLead do the rest.
                </p>
              </div>
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col gap-3">
            <Button
              onClick={onStartDemo}
              disabled={isLoading}
              className="w-full h-12 bg-[#0F4C3A] hover:bg-[#0a3328] text-lg font-semibold"
              data-testid="start-demo-btn"
            >
              {isLoading ? (
                "Setting up..."
              ) : (
                <>
                  <Play className="w-5 h-5 mr-2" />
                  Start Demo
                  <Badge className="ml-2 bg-white/20 text-white">~2 min</Badge>
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              onClick={onSkip}
              className="text-[#57534E]"
              data-testid="skip-demo-btn"
            >
              Skip and add my own leads
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export const OnboardingReminderBanner = ({ onStartSession, onDismiss }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-r from-amber-50 to-amber-100 border border-amber-200 rounded-xl p-4 mb-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-200 rounded-lg flex items-center justify-center">
            <Zap className="w-5 h-5 text-amber-700" />
          </div>
          <div>
            <p className="font-medium text-amber-900">
              Complete your 2-minute demo Momentum Session
            </p>
            <p className="text-sm text-amber-700">
              See how NudgeLead helps you catch leads before they go cold.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={onStartSession}
            size="sm"
            className="bg-amber-600 hover:bg-amber-700 text-white"
            data-testid="resume-demo-btn"
          >
            <Play className="w-4 h-4 mr-1" />
            Continue Demo
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            className="text-amber-700 hover:text-amber-900"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
};

export const DemoLeadBadge = () => {
  return (
    <Badge className="bg-purple-100 text-purple-700 text-xs font-medium">
      Example Lead
    </Badge>
  );
};

export const DemoSessionHeader = () => {
  return (
    <div className="text-center mb-4">
      <Badge className="bg-purple-100 text-purple-700 mb-2">
        <Sparkles className="w-3 h-3 mr-1" />
        Demo Session
      </Badge>
      <p className="text-sm text-stone-400">
        These sample leads show how NudgeLead helps you catch leads before they go cold.
      </p>
    </div>
  );
};

export const DemoCompletionModal = ({ isOpen, onAddLead, onClose }) => {
  const navigate = useNavigate();

  const handleAddLead = () => {
    onAddLead?.();
    navigate("/app/leads?action=add");
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b52] p-8 text-white text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", damping: 10 }}
              className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4"
            >
              <PartyPopper className="w-10 h-10" />
            </motion.div>
            <h1 className="text-2xl font-bold mb-2">Momentum Complete!</h1>
          </div>

          {/* Content */}
          <div className="p-8 text-center">
            <div className="mb-6">
              <div className="flex items-center justify-center gap-2 mb-4">
                <CheckCircle2 className="w-6 h-6 text-green-500" />
                <span className="text-lg font-semibold text-[#1C1917]">
                  You just protected 3 leads from going cold.
                </span>
              </div>
              <p className="text-[#57534E]">
                Now add your real leads and NudgeLead will keep your pipeline moving.
              </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="bg-stone-50 rounded-xl p-4">
                <div className="text-2xl font-bold text-[#0F4C3A]">3</div>
                <div className="text-xs text-[#57534E]">Leads Protected</div>
              </div>
              <div className="bg-stone-50 rounded-xl p-4">
                <div className="text-2xl font-bold text-[#0F4C3A]">2</div>
                <div className="text-xs text-[#57534E]">Minutes Spent</div>
              </div>
              <div className="bg-stone-50 rounded-xl p-4">
                <div className="text-2xl font-bold text-[#0F4C3A]">100%</div>
                <div className="text-xs text-[#57534E]">Complete</div>
              </div>
            </div>

            {/* CTA */}
            <Button
              onClick={handleAddLead}
              className="w-full h-12 bg-[#0F4C3A] hover:bg-[#0a3328] text-lg font-semibold"
              data-testid="add-first-lead-btn"
            >
              <Plus className="w-5 h-5 mr-2" />
              Add Your First Lead
            </Button>
            
            <Button
              variant="ghost"
              onClick={onClose}
              className="w-full mt-3 text-[#57534E]"
            >
              I'll add leads later
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export const useOnboarding = () => {
  const [status, setStatus] = useState({
    needs_onboarding: false,
    has_demo_leads: false,
    demo_lead_count: 0,
    real_lead_count: 0,
    onboarding_started: false,
    onboarding_completed: false,
    demo_session_completed: false,
    show_reminder_banner: false
  });
  const [loading, setLoading] = useState(true);

  const fetchStatus = async () => {
    try {
      const response = await axios.get(`${API}/api/onboarding/status`, {
        withCredentials: true
      });
      setStatus(response.data);
    } catch (error) {
      console.error("Error fetching onboarding status:", error);
    } finally {
      setLoading(false);
    }
  };

  const createDemoLeads = async () => {
    try {
      const response = await axios.post(`${API}/api/onboarding/create-demo-leads`, {}, {
        withCredentials: true
      });
      await fetchStatus();
      return response.data;
    } catch (error) {
      console.error("Error creating demo leads:", error);
      throw error;
    }
  };

  const completeDemoSession = async () => {
    try {
      const response = await axios.post(`${API}/api/onboarding/complete-demo-session`, {}, {
        withCredentials: true
      });
      await fetchStatus();
      return response.data;
    } catch (error) {
      console.error("Error completing demo session:", error);
      throw error;
    }
  };

  const skipOnboarding = async () => {
    try {
      const response = await axios.post(`${API}/api/onboarding/skip`, {}, {
        withCredentials: true
      });
      await fetchStatus();
      return response.data;
    } catch (error) {
      console.error("Error skipping onboarding:", error);
      throw error;
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  return {
    status,
    loading,
    fetchStatus,
    createDemoLeads,
    completeDemoSession,
    skipOnboarding
  };
};

export default {
  OnboardingWelcome,
  OnboardingReminderBanner,
  DemoLeadBadge,
  DemoSessionHeader,
  DemoCompletionModal,
  useOnboarding
};
