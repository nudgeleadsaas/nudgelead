import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Sparkles, Lightbulb, User, Home, Activity } from "lucide-react";
import { format, addDays } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const STATUSES = ["New", "Nurturing", "Active", "Closed"];
const SITUATIONS = [
  "Actively looking",
  "Looking soon (30-90 days)",
  "Just browsing",
  "Past client / referral",
  "Unknown"
];
const LEAD_SOURCES = ["Zillow", "Realtor.com", "Referral", "Open house", "Website", "Other"];
const LEAD_TYPES = ["Buyer", "Seller", "Investor"];
const TIMELINES = ["ASAP", "1-3 months", "3-6 months", "6+ months", "Just browsing"];
const TEMPERATURES = ["Hot", "Warm", "Cold"];

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  notes: "",
  status: "New",
  follow_up_date: null,
  last_contacted: null,
  situation: "",
  lead_source: "",
  lead_type: "",
  price_range: "",
  timeline: "",
  motivation: "",
  last_interaction: "",
  lead_temperature: "",
};

const SectionHeader = ({ icon: Icon, label }) => (
  <div className="flex items-center gap-2 pt-1 pb-1">
    <Icon className="w-4 h-4 text-[#0F4C3A]" />
    <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">{label}</span>
    <div className="flex-1 h-px bg-stone-200" />
  </div>
);

export const LeadFormModal = ({ isOpen, onClose, lead, onSuccess }) => {
  const isEditing = !!lead;

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecommending, setIsRecommending] = useState(false);
  const [recommendation, setRecommendation] = useState(null);

  useEffect(() => {
    if (lead) {
      setFormData({
        first_name: lead.first_name || "",
        last_name: lead.last_name || "",
        email: lead.email || "",
        phone: lead.phone || "",
        notes: lead.notes || "",
        status: lead.status || "New",
        follow_up_date: lead.follow_up_date ? new Date(lead.follow_up_date) : null,
        last_contacted: lead.last_contacted ? new Date(lead.last_contacted) : null,
        situation: lead.situation || "",
        lead_source: lead.lead_source || "",
        lead_type: lead.lead_type || "",
        price_range: lead.price_range || "",
        timeline: lead.timeline || "",
        motivation: lead.motivation || "",
        last_interaction: lead.last_interaction || "",
        lead_temperature: lead.lead_temperature || "",
      });
    } else {
      setFormData(EMPTY_FORM);
    }
    setRecommendation(null);
  }, [lead, isOpen]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (["situation", "status", "notes", "last_contacted", "timeline", "lead_temperature"].includes(field)) {
      setRecommendation(null);
    }
  };

  const getAIRecommendation = async () => {
    setIsRecommending(true);
    try {
      const response = await axios.post(
        `${API}/ai/recommend-followup-date`,
        {
          status: formData.status,
          situation: formData.situation,
          notes: formData.notes,
          last_contacted: formData.last_contacted ? format(formData.last_contacted, "yyyy-MM-dd") : null,
          lead_temperature: formData.lead_temperature || null,
          timeline: formData.timeline || null,
          last_interaction: formData.last_interaction || null,
        },
        { withCredentials: true }
      );
      setRecommendation(response.data);
    } catch {
      // Client-side fallback using same temperature-first logic
      const temp = (formData.lead_temperature || "").toLowerCase();
      let days = 5, reason = "Standard follow-up timing.";
      if (temp === "hot") { days = 0; reason = "Hot lead — follow up immediately."; }
      else if (temp === "warm") { days = 2; reason = "Warm lead — check in within a couple days."; }
      else if (temp === "cold") { days = 7; reason = "Cold lead — periodic check-in in about a week."; }
      else if (formData.situation === "Actively looking") { days = 2; reason = "Active buyer — follow up quickly."; }
      else if (formData.situation === "Just browsing") { days = 10; reason = "Casual browser — gentle check-in."; }
      const fallbackDate = addDays(new Date(), days);
      setRecommendation({
        success: false,
        fallback: true,
        days_until_follow_up: days,
        recommended_date: format(fallbackDate, "yyyy-MM-dd"),
        reason,
        urgency: days === 0 ? "Immediate" : days <= 2 ? "Soon" : "Standard",
      });
    } finally {
      setIsRecommending(false);
    }
  };

  const applyRecommendation = () => {
    if (recommendation?.recommended_date) {
      setFormData((prev) => ({ ...prev, follow_up_date: new Date(recommendation.recommended_date) }));
      toast.success("Follow-up date applied!");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.first_name || !formData.last_name) {
      toast.error("First and last name are required");
      return;
    }
    setIsLoading(true);
    try {
      const payload = {
        ...formData,
        follow_up_date: formData.follow_up_date ? format(formData.follow_up_date, "yyyy-MM-dd") : null,
        last_contacted: formData.last_contacted ? format(formData.last_contacted, "yyyy-MM-dd") : null,
      };
      if (isEditing) {
        await axios.put(`${API}/leads/${lead.lead_id}`, payload, { withCredentials: true });
        toast.success("Lead updated successfully");
      } else {
        await axios.post(`${API}/leads`, payload, { withCredentials: true });
        toast.success("Lead created successfully");
      }
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to save lead");
    } finally {
      setIsLoading(false);
    }
  };

  const tempColor = { Hot: "bg-red-100 text-red-700 border-red-200", Warm: "bg-amber-100 text-amber-700 border-amber-200", Cold: "bg-blue-100 text-blue-700 border-blue-200" };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] rounded-2xl max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="px-6 pt-6 pb-2">
          <DialogTitle className="text-xl font-bold" style={{ fontFamily: "Manrope, sans-serif" }}>
            {isEditing ? "Edit Lead" : "Add New Lead"}
          </DialogTitle>
          <DialogDescription>
            {isEditing ? "Update lead information" : "Add a new lead to your pipeline"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-5">
          {/* ─── SECTION: Basic Info ─── */}
          <SectionHeader icon={User} label="Basic Info" />

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="first_name">First Name *</Label>
              <Input id="first_name" value={formData.first_name} onChange={(e) => handleChange("first_name", e.target.value)} className="h-10 rounded-xl bg-stone-50 border-stone-200" placeholder="John" required data-testid="lead-first-name-input" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="last_name">Last Name *</Label>
              <Input id="last_name" value={formData.last_name} onChange={(e) => handleChange("last_name", e.target.value)} className="h-10 rounded-xl bg-stone-50 border-stone-200" placeholder="Smith" required data-testid="lead-last-name-input" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={formData.email} onChange={(e) => handleChange("email", e.target.value)} className="h-10 rounded-xl bg-stone-50 border-stone-200" placeholder="john@example.com" data-testid="lead-email-input" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" value={formData.phone} onChange={(e) => handleChange("phone", e.target.value)} className="h-10 rounded-xl bg-stone-50 border-stone-200" placeholder="(555) 123-4567" data-testid="lead-phone-input" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={formData.status} onValueChange={(v) => handleChange("status", v)}>
                <SelectTrigger className="h-10 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-status-select"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl">
                  {STATUSES.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Lead Source <span className="text-[#A8A29E] font-normal text-xs">(optional)</span></Label>
              <Select value={formData.lead_source} onValueChange={(v) => handleChange("lead_source", v)}>
                <SelectTrigger className="h-10 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-source-select"><SelectValue placeholder="Select source" /></SelectTrigger>
                <SelectContent className="rounded-xl">
                  {LEAD_SOURCES.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* ─── SECTION: Buying / Selling Details ─── */}
          <SectionHeader icon={Home} label="Buying / Selling Details" />

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Lead Type</Label>
              <Select value={formData.lead_type} onValueChange={(v) => handleChange("lead_type", v)}>
                <SelectTrigger className="h-10 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-type-select"><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent className="rounded-xl">
                  {LEAD_TYPES.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Price Range</Label>
              <Input value={formData.price_range} onChange={(e) => handleChange("price_range", e.target.value)} className="h-10 rounded-xl bg-stone-50 border-stone-200" placeholder="e.g. $300k-$500k" data-testid="lead-price-range-input" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Timeline</Label>
              <Select value={formData.timeline} onValueChange={(v) => handleChange("timeline", v)}>
                <SelectTrigger className="h-10 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-timeline-select"><SelectValue placeholder="Select timeline" /></SelectTrigger>
                <SelectContent className="rounded-xl">
                  {TIMELINES.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Situation</Label>
              <Select value={formData.situation} onValueChange={(v) => handleChange("situation", v)}>
                <SelectTrigger className="h-10 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-situation-select"><SelectValue placeholder="Select situation" /></SelectTrigger>
                <SelectContent className="rounded-xl">
                  {SITUATIONS.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Motivation <span className="text-[#A8A29E] font-normal text-xs">(optional)</span></Label>
            <Input value={formData.motivation} onChange={(e) => handleChange("motivation", e.target.value)} className="h-10 rounded-xl bg-stone-50 border-stone-200" placeholder="e.g. Growing family, relocating for work" data-testid="lead-motivation-input" />
          </div>

          {/* ─── SECTION: Engagement ─── */}
          <SectionHeader icon={Activity} label="Engagement" />

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5 col-span-2">
              <Label>Lead Temperature</Label>
              <div className="flex gap-2">
                {TEMPERATURES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleChange("lead_temperature", formData.lead_temperature === t ? "" : t)}
                    className={`flex-1 h-10 rounded-xl border text-sm font-medium transition-all ${formData.lead_temperature === t ? tempColor[t] + " ring-1 ring-offset-1" : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"}`}
                    data-testid={`lead-temp-${t.toLowerCase()}-btn`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Last Interaction <span className="text-[#A8A29E] font-normal text-xs">(optional)</span></Label>
            <Input value={formData.last_interaction} onChange={(e) => handleChange("last_interaction", e.target.value)} className="h-10 rounded-xl bg-stone-50 border-stone-200" placeholder="e.g. Toured 3 homes, liked the one on Elm St" data-testid="lead-last-interaction-input" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" value={formData.notes} onChange={(e) => handleChange("notes", e.target.value)} className="min-h-[80px] rounded-xl bg-stone-50 border-stone-200 resize-none" placeholder="Any additional context about this lead..." data-testid="lead-notes-input" />
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Follow-Up Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full h-10 justify-start text-left font-normal rounded-xl bg-stone-50 border-stone-200" data-testid="follow-up-date-btn">
                    <CalendarIcon className="mr-2 h-4 w-4 text-[#A8A29E]" />
                    {formData.follow_up_date ? format(formData.follow_up_date, "MMM d, yyyy") : <span className="text-[#A8A29E]">Select date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-xl" align="start">
                  <Calendar mode="single" selected={formData.follow_up_date} onSelect={(date) => handleChange("follow_up_date", date)} initialFocus />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1.5">
              <Label>Last Contacted</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full h-10 justify-start text-left font-normal rounded-xl bg-stone-50 border-stone-200" data-testid="last-contacted-date-btn">
                    <CalendarIcon className="mr-2 h-4 w-4 text-[#A8A29E]" />
                    {formData.last_contacted ? format(formData.last_contacted, "MMM d, yyyy") : <span className="text-[#A8A29E]">Select date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-xl" align="start">
                  <Calendar mode="single" selected={formData.last_contacted} onSelect={(date) => handleChange("last_contacted", date)} initialFocus />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* AI Follow-up Recommendation */}
          <div className="space-y-3 p-4 bg-[#E8F3F1] rounded-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0F4C3A]" />
                <Label className="text-[#0F4C3A] font-medium">Smart Follow-up Suggestion</Label>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={getAIRecommendation} disabled={isRecommending} className="h-8 rounded-lg border-[#0F4C3A] text-[#0F4C3A] hover:bg-white" data-testid="get-ai-recommendation-btn">
                {isRecommending ? "Analyzing..." : "Get Suggestion"}
              </Button>
            </div>
            {recommendation && (
              <div className="bg-white rounded-lg p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {recommendation.urgency && (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wide ${
                          recommendation.urgency === "Immediate" ? "bg-red-100 text-red-700" :
                          recommendation.urgency === "Soon" ? "bg-amber-100 text-amber-700" :
                          "bg-emerald-100 text-emerald-700"
                        }`}>{recommendation.urgency}</span>
                      )}
                    </div>
                    <p className="text-sm text-[#57534E]">{recommendation.reason}</p>
                    <p className="text-sm font-medium text-[#1C1917] mt-1">
                      {recommendation.days_until_follow_up === 0 ? "Today" : format(new Date(recommendation.recommended_date), "MMMM d, yyyy")}
                      {recommendation.days_until_follow_up > 0 && (
                        <span className="text-[#A8A29E] font-normal"> ({recommendation.days_until_follow_up} day{recommendation.days_until_follow_up !== 1 ? "s" : ""})</span>
                      )}
                    </p>
                  </div>
                </div>
                <Button type="button" size="sm" onClick={applyRecommendation} className="w-full h-8 rounded-lg bg-[#0F4C3A] hover:bg-[#0d3f30] text-white" data-testid="apply-recommendation-btn">
                  Apply This Date
                </Button>
              </div>
            )}
            {!recommendation && <p className="text-xs text-[#57534E]">Click "Get Suggestion" to get a smart follow-up date based on the lead's situation, status, and notes.</p>}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 h-11 rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading} className="flex-1 h-11 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30]" data-testid="save-lead-btn">
              {isLoading ? "Saving..." : isEditing ? "Update Lead" : "Add Lead"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default LeadFormModal;
