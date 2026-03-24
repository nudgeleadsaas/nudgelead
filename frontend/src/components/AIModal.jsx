import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Sparkles, Copy, Check, RefreshCw, Mail, MessageSquare, 
  Lightbulb, Calendar, Send, FileText, Phone, ExternalLink, 
  Undo2, Loader2 
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const AIModal = ({ isOpen, onClose, lead, onReschedule, gmailConnected = false, onLeadUpdated }) => {
  const [activeTab, setActiveTab] = useState("ai");
  const [format, setFormat] = useState("email"); // email, text, phone
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Pre-generated drafts
  const [drafts, setDrafts] = useState({
    email_subject: "",
    email_draft: "",
    text_draft: "",
    phone_script: "",
    reason: "",
    freshly_generated: false
  });
  const [editedMessage, setEditedMessage] = useState("");
  const [editedSubject, setEditedSubject] = useState("");
  
  const [copied, setCopied] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [showSendForm, setShowSendForm] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [bccSelf, setBccSelf] = useState(true);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  
  // Debounce ref for preventing rapid clicks
  const lastActionTime = useRef(0);
  const DEBOUNCE_MS = 2000;
  const previousFormat = useRef("email");

  // Fetch pre-generated drafts when modal opens
  useEffect(() => {
    if (isOpen && lead) {
      fetchDrafts();
    }
  }, [isOpen, lead?.lead_id]);

  // Update edited message when format changes
  useEffect(() => {
    if (format === "email") {
      setEditedMessage(drafts.email_draft || "");
      setEditedSubject(drafts.email_subject || "");
    } else if (format === "text") {
      setEditedMessage(drafts.text_draft || "");
      setEditedSubject("");
    } else if (format === "phone") {
      setEditedMessage(drafts.phone_script || "");
      setEditedSubject("");
    }
    
    // Track format switch
    if (previousFormat.current !== format && drafts.email_draft) {
      trackFormatSwitch(previousFormat.current, format);
    }
    previousFormat.current = format;
  }, [format, drafts]);

  const fetchDrafts = async () => {
    if (!lead) return;
    
    setIsLoading(true);
    try {
      const response = await axios.get(`${API}/leads/${lead.lead_id}/drafts`, {
        withCredentials: true,
      });
      
      setDrafts(response.data);
      
      // Set initial message based on default format (email)
      setEditedMessage(response.data.email_draft || "");
      setEditedSubject(response.data.email_subject || "");
      setFormat("email");
      
    } catch (error) {
      console.error("Error fetching drafts:", error);
      // Generate on-demand if pre-generated drafts not available
      await generateSuggestion();
    } finally {
      setIsLoading(false);
    }
  };

  const generateSuggestion = async () => {
    if (!lead) return;
    
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/ai/suggest`, {
        lead_id: lead.lead_id,
        tone: format,
        context: `Follow-up for ${lead.first_name} ${lead.last_name}`,
      }, { withCredentials: true });
      
      // Map to drafts format
      setDrafts({
        email_subject: response.data.email_subject || "",
        email_draft: response.data.message || "",
        text_draft: "",
        phone_script: "",
        reason: response.data.reason || "",
        freshly_generated: true
      });
      setEditedMessage(response.data.message || "");
      setEditedSubject(response.data.email_subject || "");
      
    } catch (error) {
      console.error("Error generating suggestion:", error);
      toast.error("Couldn't generate suggestion");
    } finally {
      setIsLoading(false);
    }
  };

  const refreshDrafts = async () => {
    if (!lead) return;
    
    setIsRefreshing(true);
    try {
      const response = await axios.post(`${API}/leads/${lead.lead_id}/drafts/refresh`, {}, {
        withCredentials: true,
      });
      
      setDrafts({
        ...response.data,
        freshly_generated: true
      });
      
      // Update message for current format
      if (format === "email") {
        setEditedMessage(response.data.email_draft || "");
        setEditedSubject(response.data.email_subject || "");
      } else if (format === "text") {
        setEditedMessage(response.data.text_draft || "");
      } else if (format === "phone") {
        setEditedMessage(response.data.phone_script || "");
      }
      
      toast.success("Drafts refreshed!");
    } catch (error) {
      console.error("Error refreshing drafts:", error);
      toast.error("Couldn't refresh drafts");
    } finally {
      setIsRefreshing(false);
    }
  };

  const trackFormatSwitch = async (fromFormat, toFormat) => {
    if (!lead) return;
    try {
      await axios.post(
        `${API}/leads/${lead.lead_id}/drafts/track-format-switch?from_format=${fromFormat}&to_format=${toFormat}`,
        {},
        { withCredentials: true }
      );
    } catch (error) {
      // Silent fail for analytics
    }
  };

  // Auto-confirm follow-up handler
  const autoConfirmFollowUp = useCallback(async (messageType, actionCallback) => {
    if (!lead) return;
    
    // Debounce check
    const now = Date.now();
    if (now - lastActionTime.current < DEBOUNCE_MS) {
      toast.info("Please wait before sending another message");
      return;
    }
    lastActionTime.current = now;
    
    setIsConfirming(true);
    
    try {
      // First, execute the action (open email/text app or copy)
      if (actionCallback) {
        actionCallback();
      }
      
      // Then auto-confirm the follow-up
      const response = await axios.post(
        `${API}/leads/${lead.lead_id}/auto-confirm-followup`,
        {
          message_type: messageType,
          message_preview: editedMessage?.substring(0, 500) || null
        },
        { withCredentials: true }
      );
      
      const data = response.data;
      
      // Show toast with undo option
      toast.success(
        <div className="flex items-center justify-between gap-4 w-full">
          <span>Follow-up logged. Next touch: <strong>{data.next_followup_formatted}</strong></span>
          <button
            onClick={() => handleUndo(data.undo_token)}
            className="flex items-center gap-1 px-2 py-1 text-sm font-medium text-amber-700 bg-amber-100 rounded hover:bg-amber-200 transition-colors"
          >
            <Undo2 className="w-3 h-3" />
            Undo
          </button>
        </div>,
        {
          duration: 6000,
          id: `followup-${lead.lead_id}`,
        }
      );
      
      // Notify parent component to refresh lead data
      if (onLeadUpdated) {
        onLeadUpdated(lead.lead_id);
      }
      
    } catch (error) {
      console.error("Auto-confirm failed:", error);
      toast.error("Couldn't schedule next follow-up. Please try again.");
    } finally {
      setIsConfirming(false);
    }
  }, [lead, editedMessage, onLeadUpdated]);
  
  // Handle undo action
  const handleUndo = async (undoToken) => {
    if (!lead) return;
    
    try {
      await axios.post(
        `${API}/leads/${lead.lead_id}/undo-followup`,
        { undo_token: undoToken },
        { withCredentials: true }
      );
      
      toast.dismiss(`followup-${lead.lead_id}`);
      toast.success("Follow-up undone", { duration: 2000 });
      
      // Notify parent component to refresh lead data
      if (onLeadUpdated) {
        onLeadUpdated(lead.lead_id);
      }
    } catch (error) {
      console.error("Undo failed:", error);
      if (error.response?.data?.detail === "Undo window has expired") {
        toast.error("Undo window expired");
      } else {
        toast.error("Couldn't undo. Changes have been saved.");
      }
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      
      // Auto-confirm follow-up when copying the message
      autoConfirmFollowUp(format === "phone" ? "phone" : format, null);
    } catch (error) {
      toast.error("Failed to copy");
    }
  };

  const handleCopyEmail = async () => {
    if (!lead?.email) return;
    try {
      await navigator.clipboard.writeText(lead.email);
      setCopiedEmail(true);
      toast.success("Email copied!");
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch (error) {
      toast.error("Failed to copy email");
    }
  };

  const handleCopyPhone = async () => {
    if (!lead?.phone) return;
    try {
      await navigator.clipboard.writeText(lead.phone);
      setCopiedPhone(true);
      toast.success("Phone number copied!");
      setTimeout(() => setCopiedPhone(false), 2000);
    } catch (error) {
      toast.error("Failed to copy phone");
    }
  };

  const handleSendEmail = async () => {
    if (!lead?.email) {
      toast.error("Lead doesn't have an email address");
      return;
    }
    
    setIsSending(true);
    try {
      // Convert plain text to HTML
      const htmlBody = editedMessage
        .split('\n\n')
        .map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`)
        .join('');
      
      await axios.post(`${API}/gmail/send`, {
        lead_id: lead.lead_id,
        to_email: lead.email,
        subject: emailSubject,
        body: htmlBody,
        bcc_self: bccSelf
      }, { withCredentials: true });
      
      // Auto-confirm follow-up when email is sent via Gmail
      await autoConfirmFollowUp("email", null);
      
      toast.success("Email sent successfully!");
      setShowSendForm(false);
      handleClose();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to send email");
    } finally {
      setIsSending(false);
    }
  };

  const handleOpenEmail = () => {
    if (!lead?.email) return;

    const openEmailApp = () => {
      // Use the AI-generated subject if available, otherwise create one from lead context
      const subjectText = editedSubject || 
        (lead?.target_timeframe
          ? `Checking in about your ${lead.target_timeframe} timeline`
          : "Quick follow up");

      const subject = encodeURIComponent(subjectText);
      const body = encodeURIComponent(editedMessage);

      const mailtoLink = `mailto:${lead.email}?subject=${subject}&body=${body}`;
      window.open(mailtoLink, "_blank");
    };

    // Auto-confirm follow-up and open email app
    autoConfirmFollowUp("email", openEmailApp);
  };

  const handleOpenSMS = () => {
    if (!lead?.phone) return;

    const openSMSApp = () => {
      // Clean the phone number by stripping non-numeric characters except "+"
      const cleanPhone = lead.phone.replace(/[^0-9+]/g, "");
      const encodedBody = encodeURIComponent(editedMessage);

      // Cross-device compatible SMS format
      const smsLink = `sms:${cleanPhone}?&body=${encodedBody}`;
      window.open(smsLink, "_blank");
    };

    // Auto-confirm follow-up and open SMS app
    autoConfirmFollowUp("sms", openSMSApp);
  };

  const handleClose = () => {
    setSuggestion(null);
    setEditedMessage("");
    setEditedSubject("");
    setShowSendForm(false);
    setSelectedTemplate(null);
    setActiveTab("ai");
    setFormat("email");
    onClose();
  };

  const setSuggestion = (val) => {
    // Compatibility wrapper
  };

  if (!lead) return null;

  const hasDraft = drafts.email_draft || drafts.text_draft || drafts.phone_script;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl bg-white rounded-2xl border-0 shadow-2xl p-0 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b52] px-6 py-5 text-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              Follow-Up Assistant
            </DialogTitle>
            <DialogDescription className="text-white/80 text-sm">
              Ready to follow up with {lead.first_name} {lead.last_name}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-5">
          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#0F4C3A] mx-auto mb-3" />
                <p className="text-stone-500 text-sm">Loading your draft...</p>
              </div>
            </div>
          )}

          {/* Draft Content */}
          {!isLoading && (
            <>
              {/* Format Toggle */}
              <div className="flex items-center justify-between">
                <div className="flex gap-1 bg-stone-100 p-1 rounded-lg">
                  <button
                    onClick={() => setFormat("email")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                      format === "email"
                        ? "bg-white text-[#0F4C3A] shadow-sm"
                        : "text-stone-500 hover:text-stone-700"
                    }`}
                    data-testid="format-email-btn"
                  >
                    <Mail className="w-4 h-4" />
                    Email
                  </button>
                  <button
                    onClick={() => setFormat("text")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                      format === "text"
                        ? "bg-white text-[#0F4C3A] shadow-sm"
                        : "text-stone-500 hover:text-stone-700"
                    }`}
                    data-testid="format-text-btn"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Text
                  </button>
                  <button
                    onClick={() => setFormat("phone")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                      format === "phone"
                        ? "bg-white text-[#0F4C3A] shadow-sm"
                        : "text-stone-500 hover:text-stone-700"
                    }`}
                    data-testid="format-phone-btn"
                  >
                    <Phone className="w-4 h-4" />
                    Phone Script
                  </button>
                </div>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={refreshDrafts}
                  disabled={isRefreshing}
                  className="text-stone-500 hover:text-stone-700"
                  data-testid="refresh-drafts-btn"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
                </Button>
              </div>

              {/* Why Follow Up Now */}
              {drafts.reason && (
                <div className="bg-stone-50 rounded-lg p-3 border border-stone-100">
                  <div className="flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-stone-500 uppercase tracking-wide mb-0.5">Why Follow Up Now</p>
                      <p className="text-sm text-stone-700">{drafts.reason}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Email Subject Line (only for email format) */}
              {format === "email" && (
                <div>
                  <Label className="text-sm font-medium text-stone-700 mb-2 block">Subject Line</Label>
                  <Input
                    value={editedSubject}
                    onChange={(e) => setEditedSubject(e.target.value)}
                    className="border-stone-200 focus:border-[#0F4C3A] focus:ring-[#0F4C3A]/20"
                    placeholder="Email subject line..."
                    data-testid="subject-editor"
                  />
                </div>
              )}

              {/* Message Editor */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-medium text-stone-700">
                    {format === "phone" ? "Phone Script" : format === "email" ? "Email Body" : "Message"}
                  </Label>
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-700"
                  >
                    {copied ? <Check className="w-3 h-3 text-green-600" /> : <Copy className="w-3 h-3" />}
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
                <Textarea
                  value={editedMessage}
                  onChange={(e) => setEditedMessage(e.target.value)}
                  className="min-h-[140px] resize-none border-stone-200 focus:border-[#0F4C3A] focus:ring-[#0F4C3A]/20"
                  placeholder={
                    format === "phone"
                      ? "Your phone script will appear here..."
                      : "Your message will appear here..."
                  }
                  data-testid="message-editor"
                />
                <p className="text-xs text-stone-400 mt-1.5">Edit as needed before sending</p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                {/* Email Actions */}
                {format === "email" && (
                  <div className="flex gap-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="flex-1">
                            <Button
                              onClick={handleOpenEmail}
                              disabled={!lead?.email || isConfirming}
                              className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                              data-testid="open-email-app-btn"
                            >
                              <Mail className="w-4 h-4 mr-2" />
                              Open in Email App
                              <ExternalLink className="w-3.5 h-3.5 ml-2 opacity-70" />
                            </Button>
                          </div>
                        </TooltipTrigger>
                        {!lead?.email && (
                          <TooltipContent>
                            <p>No email address on file</p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                    {/* Copy Email Button */}
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            onClick={handleCopyEmail}
                            disabled={!lead?.email}
                            variant="outline"
                            className="h-12 px-4 rounded-xl border-stone-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            data-testid="copy-email-btn"
                          >
                            {copiedEmail ? (
                              <Check className="w-4 h-4 text-green-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{copiedEmail ? "Copied!" : lead?.email ? `Copy: ${lead.email}` : "No email on file"}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                )}

                {/* Text Actions */}
                {format === "text" && (
                  <div className="flex gap-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="flex-1">
                            <Button
                              onClick={handleOpenSMS}
                              disabled={!lead?.phone || isConfirming}
                              className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                              data-testid="open-text-app-btn"
                            >
                              <MessageSquare className="w-4 h-4 mr-2" />
                              Open in Text App
                              <ExternalLink className="w-3.5 h-3.5 ml-2 opacity-70" />
                            </Button>
                          </div>
                        </TooltipTrigger>
                        {!lead?.phone && (
                          <TooltipContent>
                            <p>No phone number on file</p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                    {/* Copy Phone Button */}
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            onClick={handleCopyPhone}
                            disabled={!lead?.phone}
                            variant="outline"
                            className="h-12 px-4 rounded-xl border-stone-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            data-testid="copy-phone-btn"
                          >
                            {copiedPhone ? (
                              <Check className="w-4 h-4 text-green-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{copiedPhone ? "Copied!" : lead?.phone ? `Copy: ${lead.phone}` : "No phone on file"}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                )}

                {/* Phone Script Actions */}
                {format === "phone" && (
                  <div className="space-y-2">
                    <Button
                      onClick={handleCopy}
                      disabled={isConfirming}
                      className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
                      data-testid="copy-phone-script-btn"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 mr-2" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 mr-2" />
                          Copy Phone Script
                        </>
                      )}
                    </Button>
                    {lead?.phone && (
                      <p className="text-center text-sm text-stone-500">
                        Call: <span className="font-medium text-stone-700">{lead.phone}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Secondary Row */}
                <div className="flex gap-2">
                  <Button
                    onClick={handleCopy}
                    variant="outline"
                    className="flex-1 h-10 rounded-xl border-stone-200"
                    data-testid="copy-message-btn"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 mr-2 text-green-600" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-2" />
                        Copy Message
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={refreshDrafts}
                    variant="outline"
                    disabled={isRefreshing}
                    className="flex-1 h-10 rounded-xl border-stone-200"
                    data-testid="regenerate-btn"
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
                    Regenerate
                  </Button>
                </div>

                {/* Gmail Integration Note */}
                {format === "email" && !gmailConnected && (
                  <p className="text-center text-xs text-stone-400">
                    Connect Gmail in Settings to send directly from NudgeLead
                  </p>
                )}

                {/* Reschedule Link */}
                <button
                  onClick={() => onReschedule && onReschedule(lead)}
                  className="w-full text-center text-sm text-stone-500 hover:text-stone-700 flex items-center justify-center gap-1.5 py-2"
                  data-testid="reschedule-followup-btn"
                >
                  <Calendar className="w-4 h-4" />
                  Reschedule Follow-up
                </button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AIModal;
