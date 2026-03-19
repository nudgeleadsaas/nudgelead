import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { AIModal } from "@/components/AIModal";
import { LeadFormModal } from "@/components/LeadFormModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { 
  ArrowLeft, 
  Phone, 
  Mail, 
  Calendar as CalendarIcon, 
  Clock, 
  Sparkles, 
  Edit2, 
  Trash2,
  Menu,
  X,
  History,
  Copy,
  Check,
  Loader2,
  Zap,
  TrendingUp,
  HandHeart,
  MessageSquare,
  Pencil
} from "lucide-react";
import { format, parseISO, differenceInDays } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const LeadDetail = () => {
  const navigate = useNavigate();
  const { leadId } = useParams();
  const location = useLocation();
  const [user, setUser] = useState(location.state?.user || null);
  const [lead, setLead] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [gmailConnected, setGmailConnected] = useState(false);

  // Follow-up generator state
  const [followUpOptions, setFollowUpOptions] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editText, setEditText] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);

  // Fetch user if not in state
  useEffect(() => {
    const fetchUserAndProfile = async () => {
      try {
        if (!user) {
          const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
          setUser(response.data);
        }
        const profileResponse = await axios.get(`${API}/profile`, { withCredentials: true });
        setGmailConnected(profileResponse.data.gmail_connected || false);
      } catch (error) {
        navigate("/", { replace: true });
      }
    };
    fetchUserAndProfile();
  }, [user, navigate]);

  // Fetch lead details
  const fetchLead = async () => {
    try {
      const response = await axios.get(`${API}/leads/${leadId}`, { 
        withCredentials: true 
      });
      setLead(response.data);
    } catch (error) {
      toast.error("Failed to load lead");
      navigate("/app/leads");
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch AI suggestion history
  const fetchHistory = async () => {
    try {
      const response = await axios.get(`${API}/ai/history/${leadId}`, { 
        withCredentials: true 
      });
      setSuggestions(response.data);
    } catch (error) {
      console.error("Failed to load history");
    }
  };

  useEffect(() => {
    if (user && leadId) {
      fetchLead();
      fetchHistory();
    }
  }, [user, leadId]);

  const handleDelete = async () => {
    try {
      await axios.delete(`${API}/leads/${leadId}`, { withCredentials: true });
      toast.success("Lead deleted");
      navigate("/app/leads");
    } catch (error) {
      toast.error("Failed to delete lead");
    }
  };

  const handleMarkContacted = async () => {
    try {
      await axios.put(`${API}/leads/${leadId}`, {
        last_contacted: new Date().toISOString().split('T')[0]
      }, { withCredentials: true });
      toast.success("Marked as contacted today");
      fetchLead();
    } catch (error) {
      toast.error("Failed to update");
    }
  };

  const handleReschedule = async (date) => {
    try {
      await axios.put(`${API}/leads/${leadId}`, {
        follow_up_date: format(date, "yyyy-MM-dd")
      }, { withCredentials: true });
      toast.success("Follow-up rescheduled");
      fetchLead();
    } catch (error) {
      toast.error("Failed to reschedule");
    }
  };

  // ── Follow-up generator ──
  const ANGLE_META = [
    { key: "Opportunity", icon: Zap, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200", ring: "ring-emerald-300" },
    { key: "Insight", icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200", ring: "ring-blue-300" },
    { key: "Soft CTA", icon: HandHeart, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200", ring: "ring-amber-300" },
  ];

  const handleGenerateFollowUps = async () => {
    setIsGenerating(true);
    setFollowUpOptions(null);
    setEditingIdx(null);
    setCopiedIdx(null);
    try {
      const response = await axios.post(`${API}/ai/generate-followups`, {
        lead_id: leadId,
      }, { withCredentials: true });
      setFollowUpOptions(response.data.options);
    } catch (err) {
      const detail = err.response?.data?.detail || "";
      if (detail.toLowerCase().includes("budget")) {
        toast.error("AI budget limit reached. Add balance in Profile > Universal Key.");
      } else {
        toast.error("Couldn't generate messages. Please try again.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyOption = async (idx) => {
    const msg = editingIdx === idx ? editText : followUpOptions[idx].message;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedIdx(idx);
      toast.success("Copied to clipboard!");
      setTimeout(() => setCopiedIdx(null), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const startEditing = (idx) => {
    setEditText(followUpOptions[idx].message);
    setEditingIdx(idx);
  };

  const stopEditing = () => {
    if (editingIdx !== null && followUpOptions) {
      const updated = [...followUpOptions];
      updated[editingIdx] = { ...updated[editingIdx], message: editText };
      setFollowUpOptions(updated);
    }
    setEditingIdx(null);
  };

  const getStatusColor = (status) => {
    const colors = {
      "New": "bg-blue-100 text-blue-800",
      "Nurturing": "bg-purple-100 text-purple-800",
      "Active": "bg-green-100 text-green-800",
      "Closed": "bg-stone-100 text-stone-600"
    };
    return colors[status] || colors["New"];
  };

  const getTagColor = (tag) => {
    const colors = {
      "Hot": "bg-red-100 text-red-700",
      "Cold": "bg-sky-100 text-sky-700",
      "Long-term": "bg-amber-100 text-amber-700"
    };
    return colors[tag] || "bg-stone-100 text-stone-600";
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">Loading lead...</div>
      </div>
    );
  }

  if (!lead) {
    return null;
  }

  const daysSinceContact = lead.last_contacted
    ? differenceInDays(new Date(), parseISO(lead.last_contacted))
    : null;

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex" data-testid="lead-detail-page">
      {/* Mobile Menu Button */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-xl shadow-lg"
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Sidebar */}
      <div className={`
        fixed lg:static inset-y-0 left-0 z-40 transform 
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} 
        lg:translate-x-0 transition-transform duration-200
      `}>
        <Sidebar user={user} onAddLead={() => setIsEditModalOpen(true)} />
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-8 overflow-auto">
        <div className="max-w-4xl mx-auto">
          {/* Back Button */}
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="mb-6"
          >
            <Button
              variant="ghost"
              onClick={() => navigate(-1)}
              className="text-[#57534E] hover:text-[#1C1917]"
              data-testid="back-btn"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </motion.div>

          {/* Lead Header */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-6 lg:p-8 border border-stone-100 shadow-soft mb-6"
          >
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="text-2xl lg:text-3xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                    {lead.first_name} {lead.last_name}
                  </h1>
                  <Badge className={`${getStatusColor(lead.status)} font-medium`}>
                    {lead.status}
                  </Badge>
                </div>
                
                {/* Contact Info */}
                <div className="flex flex-wrap items-center gap-4 text-[#57534E]">
                  {lead.email && (
                    <a href={`mailto:${lead.email}`} className="flex items-center gap-2 hover:text-[#0F4C3A]">
                      <Mail className="w-4 h-4" />
                      {lead.email}
                    </a>
                  )}
                  {lead.phone && (
                    <a href={`tel:${lead.phone}`} className="flex items-center gap-2 hover:text-[#0F4C3A]">
                      <Phone className="w-4 h-4" />
                      {lead.phone}
                    </a>
                  )}
                </div>

                {/* Tags */}
                {lead.tags && lead.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {lead.tags.map((tag, idx) => (
                      <Badge key={idx} variant="secondary" className={getTagColor(tag)}>
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Lead Profile Details */}
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {lead.lead_type && (
                    <Badge variant="outline" className="border-[#0F4C3A] text-[#0F4C3A]" data-testid="lead-type-badge">{lead.lead_type}</Badge>
                  )}
                  {lead.lead_temperature && (
                    <Badge className={`font-medium ${lead.lead_temperature === 'Hot' ? 'bg-red-100 text-red-700' : lead.lead_temperature === 'Warm' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`} data-testid="lead-temp-badge">{lead.lead_temperature}</Badge>
                  )}
                  {lead.price_range && (
                    <Badge variant="secondary" className="bg-stone-100 text-stone-600" data-testid="lead-price-badge">{lead.price_range}</Badge>
                  )}
                  {lead.timeline && (
                    <Badge variant="secondary" className="bg-emerald-50 text-emerald-700" data-testid="lead-timeline-badge">{lead.timeline}</Badge>
                  )}
                  {lead.days_since_last_contact != null && (
                    <Badge variant="secondary" className="bg-stone-100 text-stone-500" data-testid="lead-days-badge">{lead.days_since_last_contact}d since contact</Badge>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button
                  onClick={() => setIsAIModalOpen(true)}
                  className="h-11 px-5 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
                  data-testid="suggest-followup-btn"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  Suggest Follow-Up
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setIsEditModalOpen(true)}
                  className="h-11 px-4 rounded-xl border-stone-200"
                  data-testid="edit-lead-btn"
                >
                  <Edit2 className="w-4 h-4" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="h-11 px-4 rounded-xl border-red-200 text-red-600 hover:bg-red-50"
                      data-testid="delete-lead-btn"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="rounded-2xl">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete Lead</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to delete {lead.first_name} {lead.last_name}? This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDelete}
                        className="rounded-xl bg-red-600 hover:bg-red-700"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </motion.div>

          {/* Details Grid */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Follow-up Info */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft"
            >
              <h2 className="font-semibold text-[#1C1917] mb-4" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Follow-up Schedule
              </h2>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-stone-50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <CalendarIcon className="w-5 h-5 text-[#0F4C3A]" />
                    <div>
                      <p className="text-sm text-[#A8A29E]">Next Follow-up</p>
                      <p className="font-medium text-[#1C1917]">
                        {lead.follow_up_date 
                          ? format(parseISO(lead.follow_up_date), "MMMM d, yyyy")
                          : "Not scheduled"
                        }
                      </p>
                    </div>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="rounded-lg">
                        Reschedule
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 rounded-xl" align="end">
                      <Calendar
                        mode="single"
                        selected={lead.follow_up_date ? parseISO(lead.follow_up_date) : undefined}
                        onSelect={(date) => date && handleReschedule(date)}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="flex items-center justify-between p-4 bg-stone-50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-[#57534E]" />
                    <div>
                      <p className="text-sm text-[#A8A29E]">Last Contacted</p>
                      <p className="font-medium text-[#1C1917]">
                        {lead.last_contacted 
                          ? `${format(parseISO(lead.last_contacted), "MMMM d, yyyy")} (${daysSinceContact} days ago)`
                          : "Never"
                        }
                      </p>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="rounded-lg"
                    onClick={handleMarkContacted}
                    data-testid="mark-contacted-btn"
                  >
                    Mark Today
                  </Button>
                </div>
              </div>
            </motion.div>

            {/* Notes & Lead Details */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft space-y-5"
            >
              {/* Motivation & Last Interaction */}
              {(lead.motivation || lead.last_interaction) && (
                <div className="space-y-3">
                  {lead.motivation && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#A8A29E] mb-1">Motivation</p>
                      <p className="text-[#1C1917] text-sm">{lead.motivation}</p>
                    </div>
                  )}
                  {lead.last_interaction && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#A8A29E] mb-1">Last Interaction</p>
                      <p className="text-[#1C1917] text-sm">{lead.last_interaction}</p>
                    </div>
                  )}
                  <div className="h-px bg-stone-100" />
                </div>
              )}

              <div>
                <h2 className="font-semibold text-[#1C1917] mb-3" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Notes
                </h2>
                {lead.notes ? (
                  <p className="text-[#57534E] whitespace-pre-wrap">{lead.notes}</p>
                ) : (
                  <p className="text-[#A8A29E] italic">No notes added yet</p>
                )}
              </div>
            </motion.div>
          </div>

          {/* ── Generate Follow-Up Section ── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mt-6 bg-white rounded-2xl border border-stone-100 shadow-soft overflow-hidden"
            data-testid="generate-followup-section"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#0F4C3A]" />
                <h2 className="font-semibold text-[#1C1917]" style={{ fontFamily: "Manrope, sans-serif" }}>
                  Follow-Up Messages
                </h2>
              </div>
              <Button
                onClick={handleGenerateFollowUps}
                disabled={isGenerating}
                className="h-10 px-5 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
                data-testid="generate-followup-btn"
              >
                {isGenerating ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating...</>
                ) : (
                  <><Sparkles className="w-4 h-4 mr-2" /> Generate Follow-Up</>
                )}
              </Button>
            </div>

            <div className="p-6">
              {/* Empty state */}
              {!followUpOptions && !isGenerating && (
                <div className="text-center py-8">
                  <Sparkles className="w-8 h-8 text-stone-300 mx-auto mb-3" />
                  <p className="text-stone-500 text-sm">
                    Click "Generate Follow-Up" to create 3 personalized text messages
                  </p>
                  <p className="text-stone-400 text-xs mt-1">
                    Each one uses a different angle to help you re-engage {lead.first_name}
                  </p>
                </div>
              )}

              {/* Loading state */}
              {isGenerating && (
                <div className="flex items-center justify-center py-10">
                  <div className="text-center">
                    <Loader2 className="w-7 h-7 animate-spin text-[#0F4C3A] mx-auto mb-3" />
                    <p className="text-stone-500 text-sm">Crafting messages for {lead.first_name}...</p>
                  </div>
                </div>
              )}

              {/* Options */}
              <AnimatePresence mode="wait">
                {followUpOptions && !isGenerating && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="space-y-3"
                  >
                    {followUpOptions.map((opt, idx) => {
                      const meta = ANGLE_META[idx] || ANGLE_META[2];
                      const Icon = meta.icon;
                      const isCopied = copiedIdx === idx;
                      const isEditing = editingIdx === idx;

                      return (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className={`rounded-xl border p-4 transition-all ${meta.border} ${meta.bg}`}
                          data-testid={`followup-option-${idx}`}
                        >
                          {/* Header row */}
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Icon className={`w-4 h-4 ${meta.color}`} />
                              <span className={`text-xs font-bold uppercase tracking-wider ${meta.color}`}>
                                Option {idx + 1} — {meta.key}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              {!isEditing && (
                                <button
                                  onClick={() => startEditing(idx)}
                                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 hover:bg-white/60 transition-colors"
                                  title="Edit"
                                  data-testid={`edit-option-${idx}-btn`}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isEditing && (
                                <button
                                  onClick={stopEditing}
                                  className="px-2 py-1 rounded-lg text-xs font-medium text-[#0F4C3A] bg-white/80 hover:bg-white transition-colors"
                                  data-testid={`done-edit-${idx}-btn`}
                                >
                                  Done
                                </button>
                              )}
                              <button
                                onClick={() => handleCopyOption(idx)}
                                className={`p-1.5 rounded-lg transition-colors ${isCopied ? "text-green-600 bg-green-100" : "text-stone-400 hover:text-stone-600 hover:bg-white/60"}`}
                                title="Copy"
                                data-testid={`copy-option-${idx}-btn`}
                              >
                                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          {/* Message body */}
                          {isEditing ? (
                            <Textarea
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="min-h-[80px] bg-white border-stone-200 rounded-lg text-sm resize-none focus:ring-1 focus:ring-[#0F4C3A]/30"
                              autoFocus
                              data-testid={`edit-option-${idx}-textarea`}
                            />
                          ) : (
                            <p
                              className="text-sm text-stone-700 leading-relaxed cursor-pointer hover:bg-white/40 rounded-lg p-2 -m-2 transition-colors"
                              onClick={() => handleCopyOption(idx)}
                              title="Click to copy"
                            >
                              {opt.message}
                            </p>
                          )}
                        </motion.div>
                      );
                    })}

                    {/* Regenerate hint */}
                    <p className="text-center text-xs text-stone-400 pt-2">
                      Tap any message to copy it. Click the pencil to edit before copying.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* AI Suggestion History */}
          {suggestions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mt-6"
            >
              <Button
                variant="ghost"
                onClick={() => setShowHistory(!showHistory)}
                className="mb-4 text-[#57534E]"
                data-testid="toggle-history-btn"
              >
                <History className="w-4 h-4 mr-2" />
                {showHistory ? "Hide" : "Show"} AI Suggestion History ({suggestions.length})
              </Button>
              
              {showHistory && (
                <div className="space-y-4">
                  {suggestions.map((suggestion, index) => (
                    <motion.div
                      key={suggestion.suggestion_id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-white rounded-xl p-5 border border-stone-100 shadow-soft"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <Badge variant="secondary" className="bg-[#E8F3F1] text-[#0F4C3A]">
                          {suggestion.tone === "email" ? "Email" : "SMS"}
                        </Badge>
                        <span className="text-xs text-[#A8A29E]">
                          {format(parseISO(suggestion.created_at), "MMM d, yyyy h:mm a")}
                        </span>
                      </div>
                      <p className="text-sm text-[#57534E] mb-2">
                        <strong>Why:</strong> {suggestion.reason}
                      </p>
                      <p className="text-sm text-[#1C1917] bg-stone-50 p-3 rounded-lg">
                        {suggestion.message}
                      </p>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </main>

      {/* AI Modal */}
      <AIModal
        isOpen={isAIModalOpen}
        onClose={() => {
          setIsAIModalOpen(false);
          fetchHistory();
        }}
        lead={lead}
        onReschedule={(lead) => {
          setIsAIModalOpen(false);
        }}
        gmailConnected={gmailConnected}
        onLeadUpdated={() => {
          fetchLead();
          fetchHistory();
        }}
      />

      {/* Edit Lead Modal */}
      <LeadFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        lead={lead}
        onSuccess={() => {
          fetchLead();
          setIsEditModalOpen(false);
        }}
      />
    </div>
  );
};

export default LeadDetail;
