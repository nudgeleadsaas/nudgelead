import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Target, Clock, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const MomentumCard = ({ onStartSession }) => {
  const [sessionData, setSessionData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchMomentumSession();
  }, []);

  const fetchMomentumSession = async () => {
    try {
      const response = await axios.get(`${API}/momentum/session`, {
        withCredentials: true,
      });
      setSessionData(response.data);
    } catch (error) {
      console.error("Error fetching momentum session:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-6 mb-6">
        <div className="animate-pulse flex items-center gap-4">
          <div className="w-12 h-12 bg-amber-200 rounded-xl"></div>
          <div className="flex-1">
            <div className="h-5 bg-amber-200 rounded w-48 mb-2"></div>
            <div className="h-4 bg-amber-200 rounded w-32"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!sessionData) return null;

  const { total_followups, estimated_minutes, has_overdue, has_action_needed, message } = sessionData;

  // No follow-ups - show success state
  if (total_followups === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200 rounded-2xl p-6 mb-6"
        data-testid="momentum-card-clear"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-emerald-900">
              You're clear for today
            </h3>
            <p className="text-emerald-700 text-sm">
              Momentum maintained. Great work!
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-6 mb-6"
      data-testid="momentum-card"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Left side - Info */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <Target className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-lg font-semibold text-amber-900">
                Today's Momentum Session
              </h3>
              {has_overdue && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                  <AlertCircle className="w-3 h-3" />
                  At Risk
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-sm text-amber-800">
              <span className="font-semibold text-lg text-amber-900">
                {total_followups} follow-up{total_followups !== 1 ? "s" : ""}
              </span>
              <span className="text-amber-600">•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                ~{estimated_minutes} min{estimated_minutes !== 1 ? "s" : ""}
              </span>
            </div>
            <p className="text-xs text-amber-700 mt-1">
              Protect your leads before they go cold.
            </p>
            {has_action_needed && !has_overdue && (
              <p className="text-xs text-amber-700 mt-1">
                Active leads waiting for your response
              </p>
            )}
          </div>
        </div>

        {/* Right side - CTA */}
        <Button
          onClick={onStartSession}
          className="bg-amber-600 hover:bg-amber-700 text-white font-semibold px-6 py-2.5 rounded-xl shadow-sm"
          data-testid="start-momentum-session-btn"
        >
          Start Session
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </div>
    </motion.div>
  );
};

export default MomentumCard;
