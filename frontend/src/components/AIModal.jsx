import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
import { Sparkles, Copy, Check, RefreshCw, X, Mail, MessageSquare, Lightbulb, Calendar } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const AIModal = ({ isOpen, onClose, lead, onReschedule }) => {
  const [tone, setTone] = useState("email");
  const [isLoading, setIsLoading] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [editedMessage, setEditedMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const generateSuggestion = async () => {
    if (!lead) return;
    
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/ai/suggest`, {
        lead_id: lead.lead_id,
        tone: tone
      }, { withCredentials: true });
      
      setSuggestion(response.data);
      setEditedMessage(response.data.message);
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
      toast.success("Copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error("Failed to copy");
    }
  };

  const handleClose = () => {
    setSuggestion(null);
    setEditedMessage("");
    setTone("email");
    onClose();
  };

  if (!lead) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] rounded-2xl p-0 overflow-hidden">
        {/* Header with gradient */}
        <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b51] p-6 text-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
              <Sparkles className="w-5 h-5" />
              AI Follow-Up Assistant
            </DialogTitle>
            <DialogDescription className="text-white/80">
              Generate a personalized follow-up for {lead.first_name} {lead.last_name}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-6">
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
                  Generate Follow-Up
                </>
              )}
            </Button>
          )}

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

                {/* Editable Message */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-[#57534E]">Suggested Message</Label>
                    <span className="text-xs text-[#A8A29E]">Edit as needed</span>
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
                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleCopy}
                    className="flex-1 h-11 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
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
                        Copy Message
                      </>
                    )}
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={generateSuggestion}
                    disabled={isLoading}
                    className="h-11 px-4 rounded-xl border-stone-200"
                    data-testid="regenerate-btn"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={() => onReschedule(lead)}
                    className="h-11 px-4 rounded-xl border-stone-200"
                    data-testid="reschedule-btn"
                  >
                    <Calendar className="w-4 h-4 mr-2" />
                    Reschedule
                  </Button>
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
