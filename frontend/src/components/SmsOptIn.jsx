import { useState } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MessageSquare } from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL;

export const SmsOptIn = ({ onComplete }) => {
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);

  const formatPhone = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const isValid = phone.replace(/\D/g, "").length >= 10 && agreed;

  const handleSubmit = async () => {
    if (!isValid) return;
    setLoading(true);
    try {
      await axios.post(
        `${API}/api/auth/sms-opt-in`,
        { phone_number: phone, sms_opt_in: true },
        { withCredentials: true }
      );
      onComplete();
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto"
    >
      <div className="bg-white rounded-2xl border border-stone-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b52] p-8 text-white text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4"
          >
            <MessageSquare className="w-8 h-8" />
          </motion.div>
          <h1 className="text-2xl font-bold mb-2">
            Get Text Reminders So You Don't Lose Deals
          </h1>
          <p className="text-white/80 text-sm">
            We'll text you when leads are about to go cold so you never miss a
            follow-up.
          </p>
        </div>

        <div className="p-8 space-y-6">
          <div>
            <label
              htmlFor="phone"
              className="block text-sm font-medium text-[#1C1917] mb-1.5"
            >
              Phone number
            </label>
            <input
              id="phone"
              data-testid="sms-phone-input"
              type="tel"
              placeholder="(555) 123-4567"
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              className="w-full h-12 px-4 rounded-xl border border-stone-300 focus:border-[#1f7a63] focus:ring-2 focus:ring-[#1f7a63]/20 outline-none text-base"
            />
          </div>

          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              data-testid="sms-consent-checkbox"
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-stone-300 accent-[#1f7a63]"
            />
            <span className="text-xs text-[#57534E] leading-relaxed">
              I agree to receive SMS reminders about my leads. Message frequency
              varies. Reply STOP to opt out.
            </span>
          </label>

          <Button
            data-testid="sms-continue-btn"
            onClick={handleSubmit}
            disabled={!isValid || loading}
            className="w-full h-12 bg-[#0F4C3A] hover:bg-[#0a3328] text-base font-semibold disabled:opacity-40"
          >
            {loading ? "Saving..." : "Continue"}
          </Button>
        </div>
      </div>
    </motion.div>
  );
};
