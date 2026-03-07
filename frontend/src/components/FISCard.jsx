import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Minus, Target, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const getTierColor = (tier) => {
  switch (tier) {
    case "Elite Operator":
      return "text-emerald-600";
    case "Sharp Closer":
      return "text-green-600";
    case "Reliable Pro":
      return "text-blue-600";
    case "Developing":
      return "text-amber-600";
    default:
      return "text-red-600";
  }
};

const getTierBg = (tier) => {
  switch (tier) {
    case "Elite Operator":
      return "bg-emerald-50";
    case "Sharp Closer":
      return "bg-green-50";
    case "Reliable Pro":
      return "bg-blue-50";
    case "Developing":
      return "bg-amber-50";
    default:
      return "bg-red-50";
  }
};

const getScoreColor = (score) => {
  if (score >= 90) return "text-emerald-600";
  if (score >= 80) return "text-green-600";
  if (score >= 70) return "text-blue-600";
  if (score >= 60) return "text-amber-600";
  return "text-red-600";
};

export const FISCard = () => {
  const [fisData, setFisData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchFIS = async () => {
    try {
      const response = await axios.get(`${API}/fis`, { withCredentials: true });
      setFisData(response.data);
      setError(null);
    } catch (err) {
      setError("Failed to load FIS");
      console.error("FIS fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFIS();
    
    // Refresh FIS every 30 seconds
    const interval = setInterval(fetchFIS, 30000);
    return () => clearInterval(interval);
  }, []);

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6 animate-pulse">
        <div className="h-6 bg-stone-100 rounded w-3/4 mb-4"></div>
        <div className="h-16 bg-stone-100 rounded w-1/2 mb-4"></div>
        <div className="h-4 bg-stone-100 rounded w-full"></div>
      </div>
    );
  }

  if (error || !fisData) {
    return (
      <div className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6">
        <div className="text-center text-[#A8A29E]">
          <Target className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p>Unable to load score</p>
        </div>
      </div>
    );
  }

  const { fis_score, fis_previous_score, tier, trend, breakdown } = fisData;

  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendColor = trend === "up" ? "text-emerald-500" : trend === "down" ? "text-red-500" : "text-stone-400";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
      data-testid="fis-card"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-[#0F4C3A]" />
          <h3 className="font-semibold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
            Follow-Up Intelligence Score
          </h3>
        </div>
        <div className={`flex items-center gap-1 ${trendColor}`}>
          <TrendIcon className="w-4 h-4" />
          {fis_previous_score !== null && fis_previous_score !== undefined && (
            <span className="text-xs font-medium">
              {trend === "up" && "+"}
              {trend !== "neutral" && (fis_score - fis_previous_score)}
            </span>
          )}
        </div>
      </div>

      {/* Score Display */}
      <div className="flex items-end gap-3 mb-2">
        <span className={`text-5xl font-bold ${getScoreColor(fis_score)}`} style={{ fontFamily: 'Manrope, sans-serif' }}>
          {fis_score}
        </span>
        <span className={`text-sm font-medium px-3 py-1 rounded-full ${getTierBg(tier)} ${getTierColor(tier)} mb-2`}>
          {tier}
        </span>
      </div>
      
      {/* Score Change Reason */}
      {fisData.score_change && fisData.score_change.delta !== 0 && (
        <p className="text-xs text-[#A8A29E] mb-4">
          {fisData.score_change.reason}
        </p>
      )}

      {/* Breakdown */}
      <div className="space-y-3 pt-4 border-t border-stone-100">
        {/* On-Time */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[#57534E]">
            <CheckCircle2 className="w-4 h-4 text-[#0F4C3A]" />
            <span>On-Time</span>
          </div>
          <span className="text-sm font-semibold text-[#1C1917]">
            {breakdown.on_time_percent}%
          </span>
        </div>

        {/* At Risk */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[#57534E]">
            <AlertTriangle className={`w-4 h-4 ${breakdown.overdue_count > 0 ? 'text-amber-500' : 'text-stone-300'}`} />
            <span>At Risk</span>
          </div>
          <span className={`text-sm font-semibold ${breakdown.overdue_count > 0 ? 'text-amber-600' : 'text-[#1C1917]'}`}>
            {breakdown.overdue_count}
          </span>
        </div>
        
        {/* Contextual message for at-risk leads */}
        {breakdown.overdue_count > 0 && (
          <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-100">
            <p className="text-xs text-amber-700">
              Leads at risk lower your score. Following up quickly protects deals and improves performance.
            </p>
          </div>
        )}

        {/* Completion Rate */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[#57534E]">
            <Clock className="w-4 h-4 text-blue-500" />
            <span>Completion Rate</span>
          </div>
          <span className="text-sm font-semibold text-[#1C1917]">
            {breakdown.completion_rate}%
          </span>
        </div>
      </div>

      {/* Coaching Suggestions */}
      {fisData.coaching && fisData.coaching.length > 0 && (
        <div className="mt-4 pt-4 border-t border-stone-100">
          <h4 className="text-xs font-semibold text-[#57534E] uppercase tracking-wide mb-3">
            How to Improve
          </h4>
          <div className="space-y-2">
            {fisData.coaching.map((suggestion, index) => (
              <div 
                key={index}
                className="flex items-start gap-2 text-sm text-[#57534E] bg-stone-50 rounded-lg p-3"
              >
                <span className="text-[#0F4C3A] mt-0.5">•</span>
                <span>{suggestion.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Provisional indicator */}
      {breakdown.is_provisional && (
        <div className="mt-3 text-xs text-[#A8A29E] text-center">
          Provisional score ({breakdown.total_scheduled_30d}/3 follow-ups)
        </div>
      )}
    </motion.div>
  );
};

export default FISCard;
