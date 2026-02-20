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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sparkles, Copy, Check, RefreshCw, Mail, MessageSquare, Lightbulb, Calendar, Send, FileText, Phone, ExternalLink, Undo2 } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const AIModal = ({ isOpen, onClose, lead, onReschedule, gmailConnected = false, onLeadUpdated }) => {
  const [activeTab, setActiveTab] = useState("ai");
  const [tone, setTone] = useState("email");
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [editedMessage, setEditedMessage] = useState("");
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
          message_preview: editedMessage?.substring(0, 100) || null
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

  // Fetch templates when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchTemplates();
    }
  }, [isOpen, tone]);

  const fetchTemplates = async () => {
    try {
      const response = await axios.get(`${API}/templates?tone=${tone}`, { withCredentials: true });
      setTemplates(response.data);
    } catch (error) {
      console.error("Failed to fetch templates");
    }
  };

  const applyTemplate = async (template) => {
    if (!lead) return;
    
    setIsLoading(true);
    try {
      const response = await axios.post(
        `${API}/templates/${template.template_id}/apply?lead_id=${lead.lead_id}`,
        {},
        { withCredentials: true }
      );
      
      setSelectedTemplate(template);
      setSuggestion({
        reason: `Using "${template.name}" template`,
        message: response.data.body,
        tone: response.data.tone
      });
      setEditedMessage(response.data.body);
      setEmailSubject(response.data.subject || `Following up - ${lead.first_name}`);
    } catch (error) {
      toast.error("Failed to apply template");
    } finally {
      setIsLoading(false);
    }
  };

  const generateSuggestion = async () => {
    if (!lead) return;
    
    setIsLoading(true);
    setSelectedTemplate(null);
    try {
      const response = await axios.post(`${API}/ai/suggest`, {
        lead_id: lead.lead_id,
        tone: tone
      }, { withCredentials: true });
      
      setSuggestion(response.data);
      setEditedMessage(response.data.message);
      
      // Extract subject from email if present
      const subjectMatch = response.data.message.match(/Subject:\s*(.+?)(?:\n|$)/i);
      if (subjectMatch) {
        setEmailSubject(subjectMatch[1].trim());
        // Remove subject line from message
        setEditedMessage(response.data.message.replace(/Subject:\s*.+?\n/i, '').trim());
      } else {
        setEmailSubject(`Following up - ${lead.first_name}`);
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to generate suggestion");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      
      // Auto-confirm follow-up when copying the message
      autoConfirmFollowUp(tone, null);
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
      const timeframe = lead?.target_timeframe;
      const subjectText = timeframe
        ? `Checking in about your ${timeframe} timeline`
        : "Quick follow up";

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

    // Cross-device compatible SMS format
    const smsLink = `sms:${cleanPhone}?&body=${encodedBody}`;

    window.open(smsLink, "_blank");
    toast.success("Opening text app...");
  };

  const handleClose = () => {
    setSuggestion(null);
    setEditedMessage("");
    setEmailSubject("");
    setTone("email");
    setShowSendForm(false);
    setSelectedTemplate(null);
    setActiveTab("ai");
    onClose();
  };

  if (!lead) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[650px] rounded-2xl p-0 overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Header with gradient */}
        <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b51] p-6 text-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
              <Sparkles className="w-5 h-5" />
              Follow-Up Assistant
            </DialogTitle>
            <DialogDescription className="text-white/80">
              Create a follow-up for {lead.first_name} {lead.last_name}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-6">
          {/* Tabs for AI vs Templates */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2 mb-4 bg-stone-100 rounded-xl p-1">
              <TabsTrigger 
                value="ai" 
                className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                AI Generate
              </TabsTrigger>
              <TabsTrigger 
                value="templates" 
                className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm"
              >
                <FileText className="w-4 h-4 mr-2" />
                Templates
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ai" className="space-y-4">
              {/* Tone Selection */}
              <div className="space-y-2">
                <Label className="text-[#57534E]">Message Type</Label>
                <Select value={tone} onValueChange={setTone}>
                  <SelectTrigger className="w-full h-12 rounded-xl bg-stone-50 border-stone-200" data-testid="tone-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="email">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    Email Message
                  </div>
                </SelectItem>
                <SelectItem value="sms">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    Text Message (SMS)
                  </div>
                </SelectItem>
                <SelectItem value="phone">
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4" />
                    Phone Script
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

              {/* Generate Button */}
              {!suggestion && (
                <Button
                  onClick={generateSuggestion}
                  disabled={isLoading}
                  className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold btn-press"
                  data-testid="generate-suggestion-btn"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Generate with AI
                    </>
                  )}
                </Button>
              )}
            </TabsContent>

            <TabsContent value="templates" className="space-y-4">
              {/* Tone filter for templates */}
              <div className="space-y-2">
                <Label className="text-[#57534E]">Message Type</Label>
                <Select value={tone} onValueChange={setTone}>
                  <SelectTrigger className="w-full h-12 rounded-xl bg-stone-50 border-stone-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="email">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        Email Templates
                      </div>
                    </SelectItem>
                    <SelectItem value="sms">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4" />
                        SMS Templates
                      </div>
                    </SelectItem>
                    <SelectItem value="phone">
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4" />
                        Phone Scripts
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Template list */}
              <div className="max-h-[300px] overflow-y-auto space-y-2">
                {templates.length > 0 ? (
                  templates.map((template) => (
                    <motion.button
                      key={template.template_id}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => applyTemplate(template)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        selectedTemplate?.template_id === template.template_id
                          ? 'border-[#0F4C3A] bg-[#E8F3F1]'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                      disabled={isLoading}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-[#1C1917]">{template.name}</span>
                        {template.is_default && (
                          <span className="text-xs bg-stone-100 text-stone-600 px-2 py-0.5 rounded">Default</span>
                        )}
                      </div>
                      <p className="text-sm text-[#A8A29E] line-clamp-2">{template.body}</p>
                    </motion.button>
                  ))
                ) : (
                  <div className="text-center py-8 text-[#A8A29E]">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>No {tone} templates yet</p>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>

          {/* AI Suggestion Result */}
          <AnimatePresence>
            {suggestion && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                {/* Why to follow up */}
                <div className="p-4 bg-[#E8F3F1] rounded-xl">
                  <div className="flex items-start gap-3">
                    <Lightbulb className="w-5 h-5 text-[#0F4C3A] mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-[#0F4C3A] mb-1">Why Follow Up Now</p>
                      <p className="text-sm text-[#57534E]">{suggestion.reason}</p>
                    </div>
                  </div>
                </div>

                {/* Send Form (if Gmail connected and email tone) */}
                {showSendForm && tone === "email" && gmailConnected && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="p-4 bg-blue-50 rounded-xl border border-blue-100 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-blue-700 font-medium">
                      <Send className="w-4 h-4" />
                      Send via Gmail
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">To</Label>
                      <Input 
                        value={lead.email || ""} 
                        disabled 
                        className="bg-white/80"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Subject</Label>
                      <Input 
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        placeholder="Email subject"
                        className="bg-white"
                        data-testid="email-subject-input"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox 
                        id="bcc-self" 
                        checked={bccSelf}
                        onCheckedChange={setBccSelf}
                      />
                      <Label htmlFor="bcc-self" className="text-sm cursor-pointer">
                        Send a copy to myself (BCC)
                      </Label>
                    </div>
                  </motion.div>
                )}

                {/* Editable Message */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-[#57534E]">Suggested Message</Label>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopy}
                        className="flex items-center gap-1.5 text-xs text-[#0F4C3A] hover:text-[#0d3f30] transition-colors px-2 py-1 rounded-md hover:bg-[#E8F3F1]"
                        data-testid="inline-copy-btn"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <span className="text-xs text-[#A8A29E]">Edit as needed</span>
                    </div>
                  </div>
                  <div className="ai-gradient-border">
                    <Textarea
                      value={editedMessage}
                      onChange={(e) => setEditedMessage(e.target.value)}
                      className="min-h-[160px] rounded-xl bg-white border-0 resize-none focus:ring-0"
                      data-testid="ai-message-textarea"
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-3">
                  {/* Primary Action - Open in Email App (for email tone) */}
                  {tone === "email" && (
                    <div className="flex gap-2">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex-1">
                              <Button
                                onClick={handleOpenEmail}
                                disabled={!lead?.email}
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

                  {/* Primary Action - Open in Text App (for text/SMS tone) */}
                  {tone === "sms" && (
                    <div className="flex gap-2">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex-1">
                              <Button
                                onClick={handleOpenSMS}
                                disabled={!lead?.phone}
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

                  {/* Secondary Actions Row */}
                  <div className="flex flex-wrap items-center gap-3">
                    {/* Copy Button */}
                    <Button
                      onClick={handleCopy}
                      variant="outline"
                      className="flex-1 h-11 rounded-xl border-stone-200 font-medium"
                      data-testid="copy-message-btn"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 mr-2" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 mr-2" />
                          Copy
                        </>
                      )}
                    </Button>
                    
                    {/* Regenerate Button */}
                    <Button
                      variant="outline"
                      onClick={generateSuggestion}
                      disabled={isLoading}
                      className="flex-1 h-11 rounded-xl border-[#0F4C3A] text-[#0F4C3A] hover:bg-[#E8F3F1] font-medium"
                      data-testid="regenerate-btn"
                    >
                      <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                      {isLoading ? 'Generating...' : 'Regenerate'}
                    </Button>
                  </div>

                  {/* Send via Gmail - Only if connected and email tone */}
                  {tone === "email" && gmailConnected && lead.email && (
                    <div className="pt-2 border-t border-stone-100">
                      {!showSendForm ? (
                        <Button
                          onClick={() => setShowSendForm(true)}
                          variant="outline"
                          className="w-full h-11 rounded-xl border-blue-200 text-blue-600 hover:bg-blue-50 font-medium"
                          data-testid="show-send-form-btn"
                        >
                          <Send className="w-4 h-4 mr-2" />
                          Send via Gmail Instead
                        </Button>
                      ) : (
                        <Button
                          onClick={handleSendEmail}
                          disabled={isSending || !emailSubject}
                          className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                          data-testid="send-email-btn"
                        >
                          {isSending ? (
                            <>
                              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                              Sending...
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4 mr-2" />
                              Send Now
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  )}
                  
                  {/* Show hint if Gmail not connected */}
                  {tone === "email" && !gmailConnected && lead.email && (
                    <p className="text-xs text-[#A8A29E] text-center">
                      Connect Gmail in Settings to send directly from NudgeLead
                    </p>
                  )}
                  
                  {/* Reschedule Button */}
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="ghost"
                      onClick={() => onReschedule(lead)}
                      className="h-10 px-4 rounded-xl text-[#A8A29E] hover:text-[#57534E] hover:bg-stone-50"
                      data-testid="reschedule-btn"
                    >
                      <Calendar className="w-4 h-4 mr-2" />
                      Reschedule Follow-up
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Disclaimer */}
          <p className="text-xs text-center text-[#A8A29E]">
            AI-generated suggestions. Review and personalize before sending.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AIModal;
