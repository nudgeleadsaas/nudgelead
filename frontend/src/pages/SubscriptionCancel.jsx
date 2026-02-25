import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { XCircle, ArrowLeft, RefreshCw } from "lucide-react";

const SubscriptionCancel = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md"
      >
        <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <XCircle className="w-8 h-8 text-[#57534E]" />
        </div>

        <h1 className="text-2xl font-bold text-[#1C1917] mb-2">
          Checkout Canceled
        </h1>
        <p className="text-[#57534E] mb-6">
          No worries! Your checkout was canceled and you haven't been charged.
        </p>

        <div className="bg-stone-50 rounded-lg p-4 mb-6 text-left">
          <p className="text-sm font-medium text-[#1C1917] mb-2">
            Still thinking about it?
          </p>
          <p className="text-sm text-[#57534E]">
            NudgeLead Pro comes with a 14-day free trial. Try all features risk-free 
            — cancel anytime if it's not for you.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Button
            onClick={() => navigate("/pricing")}
            className="w-full bg-[#0F4C3A] hover:bg-[#0a3328]"
            data-testid="try-again-btn"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
            className="text-[#57534E]"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

export default SubscriptionCancel;
