import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Target, 
  X, 
  ArrowRight, 
  Mail, 
  MessageSquare, 
  Copy, 
  Check, 
  Sparkles,
  ChevronRight,
  Undo2,
  Loader2,
  Phone,
  RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import axios from "axios";
import { DemoSessionHeader } from "@/components/Onboarding";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const MomentumSession = ({ isOpen, onClose, onComplete, onDemoComplete }) => {
  const [sessionId, setSessionId] = useState(null);
  const [leads, setLeads] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [format, setFormat] = useState("email"); // email, text, phone
  const [editedMessage, setEditedMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [showCompletion, setShowCompletion] = useState(false);
  const [isDemoSession, setIsDemoSession] = useState(false);
  
  // Debounce ref
  const lastActionTime = useRef(0);
  const DEBOUNCE_MS = 2000;

  useEffect(() => {
    if (isOpen) {
      startSession();
    }
  }, [isOpen]);

  // Update message when format changes
  useEffect(() => {
    const currentLead = leads[currentIndex];
    if (!currentLead) return;
    
    if (format === "email") {
      setEditedMessage(currentLead.email_draft || "");
    } else if (format === "text") {
      setEditedMessage(currentLead.text_draft || "");
    } else if (format === "phone") {
      setEditedMessage(currentLead.phone_script || "");
    }
  }, [format, currentIndex, leads]);

  const startSession = async () => {
    setIsLoading(true);
    setShowCompletion(false);
    setCompletedCount(0);
    setCurrentIndex(0);
    setFormat("email");
    setSessionStartTime(Date.now());
    setIsDemoSession(false);
    
    try {
      // Get session data with pre-generated drafts
      const sessionResponse = await axios.get(`${API}/momentum/session`, {
        withCredentials: true,
      });
      
      if (sessionResponse.data.total_followups === 0) {
        setLeads([]);
        setIsLoading(false);
        return;
      }
      
      const leadsData = sessionResponse.data.leads;
      setLeads(leadsData);
      
      // Check if this is a demo session (all leads are demo leads)
      const allDemoLeads = leadsData.every(lead => 
        lead.is_demo === true || (lead.lead_id && lead.lead_id.startsWith("demo_"))
      );
      setIsDemoSession(allDemoLeads);
      
      // Start the session for tracking
      const startResponse = await axios.post(`${API}/momentum/start`, {}, {
        withCredentials: true,
      });
      setSessionId(startResponse.data.session_id);
      
      // Load first lead's draft
      if (leadsData.length > 0) {
        const firstLead = leadsData[0];
        // Use pre-generated draft or fetch if missing
        if (firstLead.email_draft) {
          setEditedMessage(firstLead.email_draft);
        } else {
          await fetchDraftsForLead(firstLead.lead_id, 0);
        }
      }
    } catch (error) {
      console.error("Error starting momentum session:", error);
      toast.error("Couldn't start session. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDraftsForLead = async (leadId, index) => {
    setIsRefreshing(true);
    try {
      const response = await axios.get(`${API}/leads/${leadId}/drafts`, {
        withCredentials: true,
      });
      
      // Update the lead in the leads array with drafts
      setLeads(prev => {
        const updated = [...prev];
        if (updated[index]) {
          updated[index] = {
            ...updated[index],
            email_draft: response.data.email_draft,
            text_draft: response.data.text_draft,
            phone_script: response.data.phone_script,
            draft_reason: response.data.reason
          };
        }
        return updated;
      });
      
      // Set the message for current format
      if (format === "email") {
        setEditedMessage(response.data.email_draft || "");
      } else if (format === "text") {
        setEditedMessage(response.data.text_draft || "");
      } else {
        setEditedMessage(response.data.phone_script || "");
      }
    } catch (error) {
      console.error("Error fetching drafts:", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const autoConfirmFollowUp = useCallback(async (messageType, actionCallback) => {
    const currentLead = leads[currentIndex];
    if (!currentLead) return;
    
    // Debounce check
    const now = Date.now();
    if (now - lastActionTime.current < DEBOUNCE_MS) {
      toast.info("Please wait before sending another message");
      return;
    }
    lastActionTime.current = now;
    
    setIsConfirming(true);
    
    try {
      // Execute the action first (open email/text app or copy)
      if (actionCallback) {
        actionCallback();
      }
      
      // Auto-confirm the follow-up
      const response = await axios.post(
        `${API}/leads/${currentLead.lead_id}/auto-confirm-followup`,
        {
          message_type: messageType,
          message_preview: editedMessage?.substring(0, 100) || null
        },
        { withCredentials: true }
      );
      
      const data = response.data;
      
      // Track momentum completion
      if (sessionId) {
        await axios.post(
          `${API}/momentum/followup-completed?session_id=${sessionId}&lead_id=${currentLead.lead_id}`,
          {},
          { withCredentials: true }
        );
      }
      
      // Show toast with undo
      toast.success(
        <div className="flex items-center justify-between gap-4 w-full">
          <span>Follow-up logged. Next: <strong>{data.next_followup_formatted}</strong></span>
          <button
            onClick={() => handleUndo(data.undo_token, currentLead.lead_id)}
            className="flex items-center gap-1 px-2 py-1 text-sm font-medium text-amber-700 bg-amber-100 rounded hover:bg-amber-200 transition-colors"
          >
            <Undo2 className="w-3 h-3" />
            Undo
          </button>
        </div>,
        {
          duration: 6000,
          id: `momentum-${currentLead.lead_id}`,
        }
      );
      
      setCompletedCount(prev => prev + 1);
      
      // Move to next lead or show completion
      setTimeout(() => {
        moveToNextLead();
      }, 500);
      
    } catch (error) {
      console.error("Auto-confirm failed:", error);
      toast.error("Couldn't log follow-up. Please try again.");
    } finally {
      setIsConfirming(false);
    }
  }, [leads, currentIndex, editedMessage, sessionId]);

  const handleUndo = async (undoToken, leadId) => {
    try {
      await axios.post(
        `${API}/leads/${leadId}/undo-followup`,
        { undo_token: undoToken },
        { withCredentials: true }
      );
      
      toast.dismiss(`momentum-${leadId}`);
      toast.success("Follow-up undone", { duration: 2000 });
      setCompletedCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Undo failed:", error);
      toast.error("Couldn't undo. Changes have been saved.");
    }
  };

  const moveToNextLead = async () => {
    if (currentIndex + 1 >= leads.length) {
      // Session complete
      await completeSession();
    } else {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      setFormat("email"); // Reset to email format
      
      // Load next lead's draft
      const nextLead = leads[nextIndex];
      if (nextLead.email_draft) {
        setEditedMessage(nextLead.email_draft);
      } else {
        await fetchDraftsForLead(nextLead.lead_id, nextIndex);
      }
    }
  };

  const skipLead = async () => {
    moveToNextLead();
  };

  const completeSession = async () => {
    setShowCompletion(true);
    
    if (sessionId) {
      try {
        await axios.post(
          `${API}/momentum/complete?session_id=${sessionId}`,
          {},
          { withCredentials: true }
        );
        
        // If this is a demo session, call the demo completion handler
        if (isDemoSession && onDemoComplete) {
          onDemoComplete();
        }
      } catch (error) {
        console.error("Error completing session:", error);
      }
    }
  };

  const handleOpenEmail = () => {
    const lead = leads[currentIndex];
    if (!lead?.email) return;
    
    const openEmailApp = () => {
      const subject = encodeURIComponent("Following up");
      const body = encodeURIComponent(editedMessage);
      window.open(`mailto:${lead.email}?subject=${subject}&body=${body}`, "_blank");
    };
    
    autoConfirmFollowUp("email", openEmailApp);
  };

  const handleOpenSMS = () => {
    const lead = leads[currentIndex];
    if (!lead?.phone) return;
    
    const openSMSApp = () => {
      const cleanPhone = lead.phone.replace(/[^0-9+]/g, "");
      const body = encodeURIComponent(editedMessage);
      window.open(`sms:${cleanPhone}?&body=${body}`, "_blank");
    };
    
    autoConfirmFollowUp("sms", openSMSApp);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      
      // Auto-confirm when copying
      autoConfirmFollowUp(leads[currentIndex]?.email ? "email" : "sms", null);
    } catch (error) {
      toast.error("Failed to copy");
    }
  };

  const handleClose = () => {
    if (sessionId && completedCount > 0) {
      completeSession();
    }
    onClose();
    if (onComplete) {
      onComplete();
    }
  };

  if (!isOpen) return null;

  const currentLead = leads[currentIndex];
  const progress = leads.length > 0 ? ((currentIndex + 1) / leads.length) * 100 : 0;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-stone-900/95 z-50 flex items-center justify-center"
        data-testid="momentum-session-overlay"
      >
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute top-6 right-6 text-stone-400 hover:text-white transition-colors"
          data-testid="close-momentum-session"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="w-full max-w-2xl px-6">
          {/* Loading state */}
          {isLoading && (
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500 mx-auto mb-4" />
              <p className="text-stone-300">Starting your momentum session...</p>
            </div>
          )}

          {/* No leads */}
          {!isLoading && leads.length === 0 && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center"
            >
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <Check className="w-10 h-10 text-emerald-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">You're clear for today</h2>
              <p className="text-stone-400 mb-8">Momentum maintained. Great work!</p>
              <Button
                onClick={handleClose}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Back to Dashboard
              </Button>
            </motion.div>
          )}

          {/* Completion screen */}
          {showCompletion && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center"
            >
              <div className="w-20 h-20 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <Target className="w-10 h-10 text-amber-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Momentum built!</h2>
              <p className="text-stone-400 mb-2">
                {completedCount} follow-up{completedCount !== 1 ? "s" : ""} completed
              </p>
              <p className="text-stone-500 text-sm mb-8">
                Next follow-ups scheduled automatically
              </p>
              <Button
                onClick={handleClose}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                Back to Dashboard
              </Button>
            </motion.div>
          )}

          {/* Active session */}
          {!isLoading && leads.length > 0 && !showCompletion && currentLead && (
            <motion.div
              key={currentLead.lead_id}
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -50, opacity: 0 }}
              className="space-y-6"
            >
              {/* Progress header */}
              <div className="text-center mb-8">
                {isDemoSession && (
                  <div className="mb-4">
                    <DemoSessionHeader />
                  </div>
                )}
                <div className="inline-flex items-center gap-2 text-amber-400 text-sm font-medium mb-2">
                  <Target className="w-4 h-4" />
                  {isDemoSession ? "DEMO MOMENTUM SESSION" : "TODAY'S MOMENTUM SESSION"}
                </div>
                <p className="text-stone-400 text-sm mb-4">Protect your leads before they go cold.</p>
                <div className="flex items-center justify-center gap-4 text-stone-400">
                  <span className="text-white font-semibold">
                    {currentIndex + 1} of {leads.length}
                  </span>
                  <div className="w-32 h-1.5 bg-stone-700 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-amber-500 rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </div>
              </div>

              {/* Lead card */}
              <div className="bg-stone-800 rounded-2xl p-6 border border-stone-700">
                {/* Lead info */}
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-semibold text-white mb-1">
                      {currentLead.first_name} {currentLead.last_name}
                    </h3>
                    <div className="flex items-center gap-2 text-sm text-stone-400">
                      {currentLead.situation && (
                        <span>{currentLead.situation}</span>
                      )}
                      {currentLead.priority_label === "overdue" && (
                        <span className="text-red-400 font-medium">• At Risk</span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={skipLead}
                    className="text-stone-500 hover:text-stone-300 text-sm"
                  >
                    Skip
                    <ChevronRight className="w-4 h-4 inline ml-1" />
                  </button>
                </div>

                {/* Format Toggle */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex gap-1 bg-stone-700 p-1 rounded-lg">
                    <button
                      onClick={() => setFormat("email")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                        format === "email"
                          ? "bg-stone-600 text-white"
                          : "text-stone-400 hover:text-stone-200"
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Email
                    </button>
                    <button
                      onClick={() => setFormat("text")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                        format === "text"
                          ? "bg-stone-600 text-white"
                          : "text-stone-400 hover:text-stone-200"
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Text
                    </button>
                    <button
                      onClick={() => setFormat("phone")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                        format === "phone"
                          ? "bg-stone-600 text-white"
                          : "text-stone-400 hover:text-stone-200"
                      }`}
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Phone
                    </button>
                  </div>
                  <button
                    onClick={() => fetchDraftsForLead(currentLead.lead_id, currentIndex)}
                    disabled={isRefreshing}
                    className="text-stone-500 hover:text-stone-300"
                  >
                    <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {/* Why Now */}
                {currentLead.draft_reason && (
                  <div className="bg-stone-700/50 rounded-lg px-3 py-2 text-sm text-stone-300 mb-3">
                    <span className="text-stone-500">Why now:</span> {currentLead.draft_reason}
                  </div>
                )}

                {/* Message Editor */}
                {isRefreshing ? (
                  <div className="bg-stone-700/50 rounded-xl p-4 mb-4">
                    <div className="flex items-center gap-2 text-stone-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading draft...</span>
                    </div>
                  </div>
                ) : (
                  <Textarea
                    value={editedMessage}
                    onChange={(e) => setEditedMessage(e.target.value)}
                    className="bg-stone-700 border-stone-600 text-white min-h-[120px] resize-none mb-4"
                    placeholder={format === "phone" ? "Phone script..." : "Your message..."}
                  />
                )}

                {/* Action buttons */}
                <div className="space-y-3">
                  {format === "email" && currentLead.email && (
                    <Button
                      onClick={handleOpenEmail}
                      disabled={isConfirming || isRefreshing}
                      className="w-full bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-medium py-3"
                      data-testid="momentum-open-email"
                    >
                      <Mail className="w-4 h-4 mr-2" />
                      Open in Email
                    </Button>
                  )}
                  {format === "text" && currentLead.phone && (
                    <Button
                      onClick={handleOpenSMS}
                      disabled={isConfirming || isRefreshing}
                      className="w-full bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-medium py-3"
                      data-testid="momentum-open-text"
                    >
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Open in Text App
                    </Button>
                  )}
                  {format === "phone" && (
                    <div className="space-y-2">
                      <Button
                        onClick={handleCopy}
                        disabled={isConfirming || isRefreshing}
                        className="w-full bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-medium py-3"
                      >
                        {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                        {copied ? "Copied!" : "Copy Phone Script"}
                      </Button>
                      {currentLead.phone && (
                        <p className="text-center text-sm text-stone-500">
                          Call: <span className="text-stone-300">{currentLead.phone}</span>
                        </p>
                      )}
                    </div>
                  )}
                  {format !== "phone" && (
                    <Button
                      onClick={handleCopy}
                      disabled={isConfirming || isRefreshing}
                      variant="outline"
                      className="w-full border-stone-600 text-stone-300 hover:bg-stone-700 py-3"
                      data-testid="momentum-copy-message"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 mr-2 text-green-400" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 mr-2" />
                          Copy Message
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>

              {/* Encouraging message */}
              <p className="text-center text-stone-500 text-sm">
                {leads.length - currentIndex - 1 === 0
                  ? "Last one! You've got this."
                  : `${leads.length - currentIndex - 1} more to go. Stay consistent.`}
              </p>
            </motion.div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default MomentumSession;
