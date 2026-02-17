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
import { CalendarIcon, Sparkles, Lightbulb } from "lucide-react";
import { format, addDays } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const STATUSES = ["New", "Nurturing", "Active", "Closed"];
const SITUATIONS = [
  "Actively looking",
  "Looking soon (30–90 days)",
  "Just browsing",
  "Past client / referral",
  "Unknown"
];
const LEAD_SOURCES = [
  "Zillow",
  "Realtor.com",
  "Referral",
  "Open house",
  "Website",
  "Other"
];

export const LeadFormModal = ({ isOpen, onClose, lead, onSuccess }) => {
  const isEditing = !!lead;
  
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    notes: "",
    status: "New",
    follow_up_date: null,
    last_contacted: null,
    situation: "",
    lead_source: ""
  });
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
        lead_source: lead.lead_source || ""
      });
    } else {
      setFormData({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        notes: "",
        status: "New",
        follow_up_date: null,
        last_contacted: null,
        situation: "",
        lead_source: ""
      });
    }
  }, [lead, isOpen]);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear recommendation when user changes relevant fields
    if (['situation', 'status', 'notes', 'last_contacted'].includes(field)) {
      setRecommendation(null);
    }
  };

  const getAIRecommendation = async () => {
    setIsRecommending(true);
    try {
      const response = await axios.post(`${API}/ai/recommend-followup-date`, {
        status: formData.status,
        situation: formData.situation,
        notes: formData.notes,
        last_contacted: formData.last_contacted 
          ? format(formData.last_contacted, "yyyy-MM-dd") 
          : null
      }, { withCredentials: true });
      
      setRecommendation(response.data);
      
      // Show appropriate toast based on response
      if (response.data.fallback) {
        toast.info("Using smart timing based on lead situation");
      }
    } catch (error) {
      // Even on network error, provide a sensible fallback to the user
      const fallbackDays = formData.situation === "Actively looking" ? 2 
        : formData.situation === "Looking soon (30–90 days)" ? 5
        : formData.situation === "Just browsing" ? 14
        : formData.situation === "Past client / referral" ? 14
        : 5;
      
      const fallbackDate = addDays(new Date(), fallbackDays);
      setRecommendation({
        success: false,
        fallback: true,
        days_until_follow_up: fallbackDays,
        recommended_date: format(fallbackDate, "yyyy-MM-dd"),
        reason: "Suggested based on typical timing for this lead type."
      });
      toast.info("Using smart timing based on lead situation");
    } finally {
      setIsRecommending(false);
    }
  };

  const applyRecommendation = () => {
    if (recommendation?.recommended_date) {
      setFormData(prev => ({
        ...prev,
        follow_up_date: new Date(recommendation.recommended_date)
      }));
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
        follow_up_date: formData.follow_up_date 
          ? format(formData.follow_up_date, "yyyy-MM-dd") 
          : null,
        last_contacted: formData.last_contacted 
          ? format(formData.last_contacted, "yyyy-MM-dd") 
          : null
      };

      if (isEditing) {
        await axios.put(`${API}/leads/${lead.lead_id}`, payload, { 
          withCredentials: true 
        });
        toast.success("Lead updated successfully");
      } else {
        await axios.post(`${API}/leads`, payload, { 
          withCredentials: true 
        });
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px] rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>
            {isEditing ? "Edit Lead" : "Add New Lead"}
          </DialogTitle>
          <DialogDescription>
            {isEditing ? "Update lead information" : "Add a new lead to your pipeline"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 py-4">
          {/* Name Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="first_name">First Name *</Label>
              <Input
                id="first_name"
                value={formData.first_name}
                onChange={(e) => handleChange("first_name", e.target.value)}
                className="h-11 rounded-xl bg-stone-50 border-stone-200"
                placeholder="John"
                required
                data-testid="lead-first-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="last_name">Last Name *</Label>
              <Input
                id="last_name"
                value={formData.last_name}
                onChange={(e) => handleChange("last_name", e.target.value)}
                className="h-11 rounded-xl bg-stone-50 border-stone-200"
                placeholder="Smith"
                required
                data-testid="lead-last-name-input"
              />
            </div>
          </div>

          {/* Contact Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange("email", e.target.value)}
                className="h-11 rounded-xl bg-stone-50 border-stone-200"
                placeholder="john@example.com"
                data-testid="lead-email-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                className="h-11 rounded-xl bg-stone-50 border-stone-200"
                placeholder="(555) 123-4567"
                data-testid="lead-phone-input"
              />
            </div>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label>Status</Label>
            <Select 
              value={formData.status} 
              onValueChange={(value) => handleChange("status", value)}
            >
              <SelectTrigger className="h-11 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-status-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>{status}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Situation */}
          <div className="space-y-2">
            <Label>What's the lead's situation?</Label>
            <Select 
              value={formData.situation} 
              onValueChange={(value) => handleChange("situation", value)}
            >
              <SelectTrigger className="h-11 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-situation-select">
                <SelectValue placeholder="Select situation" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {SITUATIONS.map((situation) => (
                  <SelectItem key={situation} value={situation}>{situation}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Lead Source */}
          <div className="space-y-2">
            <Label>Lead Source <span className="text-[#A8A29E] font-normal">(optional)</span></Label>
            <Select 
              value={formData.lead_source} 
              onValueChange={(value) => handleChange("lead_source", value)}
            >
              <SelectTrigger className="h-11 rounded-xl bg-stone-50 border-stone-200" data-testid="lead-source-select">
                <SelectValue placeholder="Select source" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {LEAD_SOURCES.map((source) => (
                  <SelectItem key={source} value={source}>{source}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => handleChange("notes", e.target.value)}
              className="min-h-[100px] rounded-xl bg-stone-50 border-stone-200 resize-none"
              placeholder="Add any notes about this lead..."
              data-testid="lead-notes-input"
            />
          </div>

          {/* AI Follow-up Recommendation */}
          <div className="space-y-3 p-4 bg-[#E8F3F1] rounded-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0F4C3A]" />
                <Label className="text-[#0F4C3A] font-medium">Smart Follow-up Suggestion</Label>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={getAIRecommendation}
                disabled={isRecommending}
                className="h-8 rounded-lg border-[#0F4C3A] text-[#0F4C3A] hover:bg-white"
                data-testid="get-ai-recommendation-btn"
              >
                {isRecommending ? "Analyzing..." : "Get Suggestion"}
              </Button>
            </div>
            
            {recommendation && (
              <div className="bg-white rounded-lg p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 mt-0.5" />
                  <div className="flex-1">
                    {recommendation.fallback && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 mb-1">
                        Smart timing
                      </span>
                    )}
                    {recommendation.success && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 mb-1">
                        AI-powered
                      </span>
                    )}
                    <p className="text-sm text-[#57534E]">{recommendation.reason}</p>
                    <p className="text-sm font-medium text-[#1C1917] mt-1">
                      Suggested: {format(new Date(recommendation.recommended_date), "MMMM d, yyyy")} 
                      <span className="text-[#A8A29E] font-normal"> ({recommendation.days_until_follow_up} days)</span>
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={applyRecommendation}
                  className="w-full h-8 rounded-lg bg-[#0F4C3A] hover:bg-[#0d3f30] text-white"
                  data-testid="apply-recommendation-btn"
                >
                  Apply This Date
                </Button>
              </div>
            )}
            
            {!recommendation && (
              <p className="text-xs text-[#57534E]">
                Click "Get Suggestion" to get a smart follow-up date based on the lead's situation, status, and notes.
              </p>
            )}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Follow-Up Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full h-11 justify-start text-left font-normal rounded-xl bg-stone-50 border-stone-200"
                    data-testid="follow-up-date-btn"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-[#A8A29E]" />
                    {formData.follow_up_date 
                      ? format(formData.follow_up_date, "MMM d, yyyy") 
                      : <span className="text-[#A8A29E]">Select date</span>
                    }
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-xl" align="start">
                  <Calendar
                    mode="single"
                    selected={formData.follow_up_date}
                    onSelect={(date) => handleChange("follow_up_date", date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            
            <div className="space-y-2">
              <Label>Last Contacted</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full h-11 justify-start text-left font-normal rounded-xl bg-stone-50 border-stone-200"
                    data-testid="last-contacted-date-btn"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-[#A8A29E]" />
                    {formData.last_contacted 
                      ? format(formData.last_contacted, "MMM d, yyyy") 
                      : <span className="text-[#A8A29E]">Select date</span>
                    }
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-xl" align="start">
                  <Calendar
                    mode="single"
                    selected={formData.last_contacted}
                    onSelect={(date) => handleChange("last_contacted", date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 h-11 rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="flex-1 h-11 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30]"
              data-testid="save-lead-btn"
            >
              {isLoading ? "Saving..." : isEditing ? "Update Lead" : "Add Lead"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default LeadFormModal;
