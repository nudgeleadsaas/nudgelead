import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Mail,
  MessageSquare,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  User,
  TrendingUp,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const FollowUp = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const leadId = searchParams.get("leadId");
  const initialType = searchParams.get("type") || "email";

  const [isLoading, setIsLoading] = useState(true);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isMarking, setIsMarking] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  const [messageType, setMessageType] = useState(initialType);
  const [draftData, setDraftData] = useState(null);
  const [editedMessage, setEditedMessage] = useState("");
  const [editedSubject, setEditedSubject] = useState("");
  const [hasEdited, setHasEdited] = useState(false);
  
  const editTimeoutRef = useRef(null);

  // Fetch draft on mount
  useEffect(() => {
    if (leadId) {
      fetchDraft();
    } else {
      navigate("/app/dashboard");
    }
  }, [leadId]);

  // Update message when type changes
  useEffect(() => {
    if (draftData) {
      if (messageType === "email") {
        setEditedMessage(draftData.ai_message_email || "");
        setEditedSubject(draftData.ai_email_subject || "");
      } else if (messageType === "text") {
        setEditedMessage(draftData.ai_message_text || "");
        setEditedSubject("");
      } else if (messageType === "phone") {
        setEditedMessage(draftData.ai_message_phone || "");
        setEditedSubject("");
      }
      setHasEdited(false);
      
      // Track format switch
      if (draftData.draft_id) {
        trackEvent("format_switched");
      }
    }
  }, [messageType, draftData?.draft_id]);

  const fetchDraft = async () => {
    try {
      const response = await axios.get(`${API}/follow-up`, {
        params: { leadId, type: initialType },
        withCredentials: true,
      });
      
      setDraftData(response.data);
      
      // Set initial message based on type
      if (initialType === "text") {
        setEditedMessage(response.data.ai_message_text || "");
        setEditedSubject("");
      } else if (initialType === "phone") {
        setEditedMessage(response.data.ai_message_phone || "");
        setEditedSubject("");
      } else {
        setEditedMessage(response.data.ai_message_email || "");
        setEditedSubject(response.data.ai_email_subject || "");
      }
    } catch (error) {
      console.error("Error fetching draft:", error);
      if (error.response?.status === 401) {
        navigate("/");
      } else {
        toast.error("Failed to load follow-up");
        navigate("/app/dashboard");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const trackEvent = async (eventType) => {
    if (!draftData?.draft_id) return;
    try {
      await axios.post(
        `${API}/follow-up/${draftData.draft_id}/track`,
        null,
        { params: { event_type: eventType }, withCredentials: true }
      );
    } catch (error) {
      // Silent fail for tracking
    }
  };

  const handleMessageChange = (e) => {
    setEditedMessage(e.target.value);
    setHasEdited(true);
    
    // Debounce tracking
    if (editTimeoutRef.current) {
      clearTimeout(editTimeoutRef.current);
    }
    editTimeoutRef.current = setTimeout(() => {
      trackEvent("message_edited");
    }, 2000);
  };

  const handleRegenerate = async () => {
    if (!draftData?.draft_id) return;
    
    setIsRegenerating(true);
    trackEvent("regenerate_clicked");
    
    try {
      const response = await axios.post(
        `${API}/follow-up/${draftData.draft_id}/regenerate`,
        {},
        { withCredentials: true }
      );
      
      setDraftData(prev => ({
        ...prev,
        ai_email_subject: response.data.ai_email_subject,
        ai_message_email: response.data.ai_message_email,
        ai_message_text: response.data.ai_message_text,
        ai_message_phone: response.data.ai_message_phone,
        ai_reason: response.data.ai_reason,
      }));
      
      // Update current message
      if (messageType === "text") {
        setEditedMessage(response.data.ai_message_text);
        setEditedSubject("");
      } else if (messageType === "phone") {
        setEditedMessage(response.data.ai_message_phone);
        setEditedSubject("");
      } else {
        setEditedMessage(response.data.ai_message_email);
        setEditedSubject(response.data.ai_email_subject || "");
      }
      
      setHasEdited(false);
      toast.success("Message regenerated");
    } catch (error) {
      toast.error("Failed to regenerate message");
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editedMessage);
      setCopied(true);
      trackEvent("copy_clicked");
      setTimeout(() => setCopied(false), 2000);
      toast.success("Copied to clipboard");
    } catch (error) {
      toast.error("Failed to copy");
    }
  };

  const handleOpenInApp = () => {
    const eventType = messageType === "text" ? "open_text_clicked" : "open_email_clicked";
    trackEvent(eventType);
    
    if (messageType === "text" && draftData.lead_phone) {
      // SMS link
      const cleanPhone = draftData.lead_phone.replace(/[^\d+]/g, "");
      const encodedBody = encodeURIComponent(editedMessage);
      window.location.href = `sms:${cleanPhone}?&body=${encodedBody}`;
    } else if (draftData.lead_email) {
      // Email link - use the AI-generated subject
      const subject = encodeURIComponent(editedSubject || "Following up");
      const body = encodeURIComponent(editedMessage);
      window.location.href = `mailto:${draftData.lead_email}?subject=${subject}&body=${body}`;
    }
  };

  const handleMarkAsSent = async () => {
    if (!draftData?.draft_id) return;
    
    setIsMarking(true);
    
    try {
      const response = await axios.post(
        `${API}/follow-up/${draftData.draft_id}/mark-sent`,
        {
          message_type: messageType,
          edited_message: editedMessage,
        },
        { withCredentials: true }
      );
      
      // Show success animation
      setShowSuccess(true);
      
      // After animation, redirect to dashboard
      setTimeout(() => {
        navigate("/app/dashboard");
      }, 2500);
    } catch (error) {
      toast.error("Failed to mark as sent");
      setIsMarking(false);
    }
  };

  const getFISColor = (score) => {
    if (score >= 80) return "bg-emerald-100 text-emerald-700";
    if (score >= 60) return "bg-amber-100 text-amber-700";
    return "bg-red-100 text-red-700";
  };

  const getCharacterCount = () => {
    if (messageType !== "text") return null;
    const count = editedMessage.length;
    const limit = 160;
    const isOver = count > limit;
    return (
      <span className={`text-sm ${isOver ? "text-red-500" : "text-[#A8A29E]"}`}>
        {count}/{limit} characters
      </span>
    );
  };

  // Success animation screen
  if (showSuccess) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", duration: 0.6 }}
          className="text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="w-24 h-24 rounded-full bg-[#0F4C3A] flex items-center justify-center mx-auto mb-6"
          >
            <CheckCircle2 className="w-12 h-12 text-white" />
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-2xl font-bold text-[#1C1917] mb-2"
            style={{ fontFamily: "Manrope, sans-serif" }}
          >
            Nice.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="text-[#57534E]"
          >
            Momentum builds consistency.
          </motion.p>
        </motion.div>
      </div>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">
          Loading follow-up...
        </div>
      </div>
    );
  }

  if (!draftData) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#57534E] mb-4">Follow-up not found</p>
          <Button onClick={() => navigate("/app/dashboard")}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#FAFAF9] flex flex-col"
      data-testid="followup-page"
    >
      {/* Header */}
      <header className="bg-white border-b border-stone-100 px-4 py-3 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <button
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2 text-[#57534E] hover:text-[#1C1917] transition-colors"
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">Back</span>
          </button>
          
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0F4C3A]" />
            <span className="text-sm font-medium text-[#1C1917]">
              Follow-Up Ready
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 max-w-2xl mx-auto w-full">
        {/* Top Section - Lead Info */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <div className="flex items-start justify-between mb-2">
            <div>
              <h1
                className="text-2xl font-bold text-[#1C1917] mb-1"
                style={{ fontFamily: "Manrope, sans-serif" }}
                data-testid="lead-name"
              >
                {draftData.lead_name}
              </h1>
              <p className="text-sm text-[#57534E]" data-testid="lead-context">
                {draftData.lead_context}
              </p>
            </div>
            
            {/* FIS Badge */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <Badge
                    className={`${getFISColor(draftData.fis_score)} px-3 py-1 font-semibold`}
                    data-testid="fis-badge"
                  >
                    <TrendingUp className="w-3 h-3 mr-1" />
                    {draftData.fis_score}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Follow-Up Intelligence Score</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          
          {/* AI Reason */}
          <div className="bg-[#E8F3F1] rounded-lg px-4 py-3 mt-4">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-[#0F4C3A]" />
              <span className="text-xs font-semibold text-[#0F4C3A] uppercase tracking-wide">
                Why Now
              </span>
            </div>
            <p className="text-sm text-[#1C1917]" data-testid="ai-reason">
              {draftData.ai_reason}
            </p>
          </div>
        </motion.div>

        {/* Message Type Toggle */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-4"
        >
          <div className="flex gap-2" data-testid="format-toggle">
            <Button
              variant={messageType === "email" ? "default" : "outline"}
              size="sm"
              onClick={() => setMessageType("email")}
              className={`flex-1 ${
                messageType === "email"
                  ? "bg-[#0F4C3A] hover:bg-[#0d3f30]"
                  : "border-stone-200"
              }`}
              disabled={!draftData.lead_email}
              data-testid="format-email"
            >
              <Mail className="w-4 h-4 mr-2" />
              Email
            </Button>
            <Button
              variant={messageType === "text" ? "default" : "outline"}
              size="sm"
              onClick={() => setMessageType("text")}
              className={`flex-1 ${
                messageType === "text"
                  ? "bg-[#0F4C3A] hover:bg-[#0d3f30]"
                  : "border-stone-200"
              }`}
              disabled={!draftData.lead_phone}
              data-testid="format-text"
            >
              <MessageSquare className="w-4 h-4 mr-2" />
              Text
            </Button>
          </div>
        </motion.div>

        {/* Message Box */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-4"
        >
          <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
            {/* Subject Line (email only) */}
            {messageType === "email" && (
              <div className="px-4 py-3 border-b border-stone-100">
                <label className="text-xs font-medium text-[#57534E] uppercase tracking-wide mb-1.5 block">
                  Subject
                </label>
                <Input
                  value={editedSubject}
                  onChange={(e) => {
                    setEditedSubject(e.target.value);
                    setHasEdited(true);
                  }}
                  placeholder="Email subject line..."
                  className="border-0 p-0 h-auto text-[#1C1917] font-medium focus-visible:ring-0 bg-transparent"
                  data-testid="subject-input"
                />
              </div>
            )}
            
            <Textarea
              value={editedMessage}
              onChange={handleMessageChange}
              placeholder="Your message..."
              className={`min-h-[200px] border-0 rounded-none resize-none focus-visible:ring-0 ${
                messageType === "text" ? "text-lg" : ""
              }`}
              data-testid="message-textarea"
            />
            
            {/* Message Actions */}
            <div className="flex items-center justify-between px-4 py-3 bg-stone-50 border-t border-stone-100">
              <div className="flex items-center gap-2">
                {getCharacterCount()}
                {hasEdited && (
                  <span className="text-xs text-[#A8A29E]">(edited)</span>
                )}
              </div>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRegenerate}
                disabled={isRegenerating}
                className="text-[#0F4C3A]"
                data-testid="regenerate-btn"
              >
                {isRegenerating ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                Regenerate
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Primary Action */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="space-y-3"
        >
          <Button
            onClick={handleOpenInApp}
            disabled={
              (messageType === "text" && !draftData.lead_phone) ||
              (messageType === "email" && !draftData.lead_email)
            }
            className="w-full h-14 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold text-lg"
            data-testid="open-in-app-btn"
          >
            <ExternalLink className="w-5 h-5 mr-2" />
            {messageType === "text" ? "Open in Messages" : "Open in Email App"}
          </Button>

          {/* Secondary Actions */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleCopy}
              className="flex-1 h-12 rounded-xl border-stone-200"
              data-testid="copy-btn"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 mr-2 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 mr-2" />
                  Copy to Clipboard
                </>
              )}
            </Button>
            
            <Button
              onClick={handleMarkAsSent}
              disabled={isMarking}
              className="flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              data-testid="mark-sent-btn"
            >
              {isMarking ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              )}
              Mark as Sent
            </Button>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="px-4 py-4 text-center">
        <p className="text-xs text-[#A8A29E]">
          Next follow-up will be scheduled automatically
        </p>
      </footer>
    </div>
  );
};

export default FollowUp;
