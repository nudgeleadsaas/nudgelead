import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Phone, Mail, Calendar, Clock, MoreHorizontal, CheckCircle2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format, parseISO, differenceInDays, isToday, isPast } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const LeadCard = ({ 
  lead, 
  onView, 
  onAISuggest, 
  onQuickUpdate,
  onLeadUpdate,
  urgency = "normal" // "overdue", "today", "upcoming", "normal"
}) => {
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

  const getUrgencyBorder = () => {
    switch (urgency) {
      case "overdue": return "border-l-4 border-l-[#D97757]";
      case "today": return "border-l-4 border-l-[#0F4C3A]";
      case "upcoming": return "border-l-4 border-l-[#E8F3F1]";
      default: return "";
    }
  };

  const getLastContactedText = () => {
    if (!lead.last_contacted) return "Never contacted";
    const days = differenceInDays(new Date(), parseISO(lead.last_contacted));
    if (days === 0) return "Contacted today";
    if (days === 1) return "Contacted yesterday";
    return `${days} days ago`;
  };

  const getFollowUpText = () => {
    if (!lead.follow_up_date) return null;
    const date = parseISO(lead.follow_up_date);
    if (isToday(date)) return { text: "Today", urgent: true };
    if (isPast(date)) {
      const days = differenceInDays(new Date(), date);
      return { text: `${days} day${days > 1 ? 's' : ''} overdue`, urgent: true };
    }
    return { text: format(date, "MMM d"), urgent: false };
  };

  const handleMarkContacted = async (e) => {
    e.stopPropagation();
    try {
      const response = await axios.post(
        `${API}/leads/${lead.lead_id}/mark-contacted`,
        {},
        { withCredentials: true }
      );
      toast.success(response.data.message);
      if (onLeadUpdate) {
        onLeadUpdate(response.data.lead);
      }
    } catch (error) {
      toast.error("Failed to mark as contacted");
    }
  };

  const followUpInfo = getFollowUpText();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.01 }}
      className={`bg-white rounded-xl border border-stone-100 shadow-soft p-5 cursor-pointer transition-all duration-300 hover:shadow-md ${getUrgencyBorder()}`}
      onClick={() => onView(lead)}
      data-testid={`lead-card-${lead.lead_id}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {/* Name and Status */}
          <div className="flex items-center gap-3 mb-2">
            <h3 className="font-semibold text-[#1C1917] truncate" style={{ fontFamily: 'Manrope, sans-serif' }}>
              {lead.first_name} {lead.last_name}
            </h3>
            <Badge className={`${getStatusColor(lead.status)} font-medium text-xs`}>
              {lead.status}
            </Badge>
          </div>

          {/* Contact Info */}
          <div className="flex flex-wrap items-center gap-4 text-sm text-[#57534E] mb-3">
            {lead.email && (
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#A8A29E]" />
                <span className="truncate max-w-[150px]">{lead.email}</span>
              </span>
            )}
            {lead.phone && (
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#A8A29E]" />
                {lead.phone}
              </span>
            )}
          </div>

          {/* Tags */}
          {lead.tags && lead.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {lead.tags.map((tag, idx) => (
                <Badge key={idx} variant="secondary" className={`${getTagColor(tag)} text-xs`}>
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {/* Follow-up and Last Contact */}
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-[#A8A29E]">
              <Clock className="w-3.5 h-3.5" />
              {getLastContactedText()}
            </span>
            {followUpInfo && (
              <span className={`flex items-center gap-1.5 ${followUpInfo.urgent ? 'text-[#D97757] font-medium' : 'text-[#57534E]'}`}>
                <Calendar className="w-3.5 h-3.5" />
                Follow-up: {followUpInfo.text}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3 rounded-lg border-stone-200 text-[#57534E] hover:bg-stone-50 font-medium"
            onClick={handleMarkContacted}
            data-testid={`mark-contacted-btn-${lead.lead_id}`}
          >
            <CheckCircle2 className="w-4 h-4 mr-1.5" />
            Contacted
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3 rounded-lg bg-[#E8F3F1] border-[#E8F3F1] text-[#0F4C3A] hover:bg-[#d9ebe8] font-medium"
            onClick={(e) => {
              e.stopPropagation();
              onAISuggest(lead);
            }}
            data-testid={`ai-suggest-btn-${lead.lead_id}`}
          >
            <Sparkles className="w-4 h-4 mr-1.5" />
            Nudge
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
              <Button variant="ghost" size="icon" className="h-9 w-9 rounded-lg">
                <MoreHorizontal className="w-4 h-4 text-[#A8A29E]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              <DropdownMenuItem 
                onClick={(e) => {
                  e.stopPropagation();
                  onView(lead);
                }}
              >
                View Details
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Notes Preview */}
      {lead.notes && (
        <div className="mt-3 pt-3 border-t border-stone-100">
          <p className="text-sm text-[#57534E] line-clamp-2">{lead.notes}</p>
        </div>
      )}
    </motion.div>
  );
};

export default LeadCard;
