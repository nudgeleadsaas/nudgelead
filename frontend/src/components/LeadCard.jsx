import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { 
  Phone, 
  Mail, 
  MoreVertical, 
  Edit, 
  Trash2, 
  Calendar, 
  Brain,
  Clock,
  CheckCircle2,
  Circle,
  AlarmClock,
  ChevronDown,
  Sparkles
} from "lucide-react";
import { format, formatDistanceToNow, parseISO, isValid } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const LeadCard = ({ lead, onEdit, onDelete, onAISuggest, onRefresh, urgency }) => {
  // Check if this is a demo lead
  const isDemoLead = lead.is_demo === true || (lead.lead_id && lead.lead_id.startsWith("demo_"));
  
  // Check if lead is at risk (overdue)
  const isAtRisk = () => {
    if (!lead.follow_up_date) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const followUp = new Date(lead.follow_up_date + "T00:00:00");
    return followUp < today;
  };
  
  const getFollowUpBadge = () => {
    if (!lead.follow_up_date) return null;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const followUp = new Date(lead.follow_up_date + "T00:00:00");
    
    if (followUp < today) {
      const daysAgo = Math.ceil((today - followUp) / (1000 * 60 * 60 * 24));
      return (
        <Badge className="bg-red-100 text-red-700 hover:bg-red-100 whitespace-nowrap">
          <Clock className="w-3 h-3 mr-1" />
          At Risk — {daysAgo}d ago
        </Badge>
      );
    } else if (followUp.getTime() === today.getTime()) {
      return (
        <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 whitespace-nowrap">
          <Clock className="w-3 h-3 mr-1" />
          Due today
        </Badge>
      );
    }
    return null;
  };

  // Check if follow-up is due today or overdue (snooze-eligible)
  const isSnoozeEligible = () => {
    if (!lead.follow_up_date) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const followUp = new Date(lead.follow_up_date + "T00:00:00");
    return followUp <= today;
  };

  const handleSnooze = async (duration) => {
    try {
      const response = await axios.post(
        `${API}/leads/${lead.lead_id}/snooze`,
        { duration },
        { withCredentials: true }
      );
      toast.success(response.data.message);
      if (onRefresh) onRefresh();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to snooze follow-up");
    }
  };

  const getLastContactedText = () => {
    if (!lead.last_contacted) return "Never contacted";
    try {
      const date = parseISO(lead.last_contacted);
      if (!isValid(date)) return "Never contacted";
      return `Contacted ${formatDistanceToNow(date, { addSuffix: true })}`;
    } catch {
      return "Never contacted";
    }
  };

  const handleMarkContacted = async () => {
    try {
      const response = await axios.post(
        `${API}/leads/${lead.lead_id}/mark-contacted`,
        {},
        { withCredentials: true }
      );
      toast.success(response.data.message);
      if (onRefresh) onRefresh();
    } catch (error) {
      toast.error("Failed to mark as contacted");
    }
  };

  // Determine contact status - use explicit field, with fallback for old data
  const contactStatus = lead.contact_status || (lead.last_contacted ? "contacted" : "new");
  const isContacted = contactStatus === "contacted";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-4 hover:shadow-md transition-shadow"
      data-testid={`lead-card-${lead.lead_id}`}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <h3 className="font-semibold text-[#1C1917] truncate" style={{ fontFamily: 'Manrope, sans-serif' }}>
              {lead.first_name} {lead.last_name}
            </h3>
            {isDemoLead && (
              <Badge 
                className="bg-purple-100 text-purple-700 text-xs font-medium flex-shrink-0"
                data-testid={`demo-lead-badge-${lead.lead_id}`}
              >
                <Sparkles className="w-3 h-3 mr-1" />
                Example Lead
              </Badge>
            )}
          </div>
          <p className="text-sm text-[#A8A29E]">{getLastContactedText()}</p>
          {isAtRisk() && (
            <p className="text-xs text-orange-600 mt-0.5">
              Leads often respond after multiple follow-ups. This lead may go cold without action.
            </p>
          )}
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-[#A8A29E]" data-testid={`lead-menu-${lead.lead_id}`}>
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            <DropdownMenuItem onClick={() => onEdit(lead)} data-testid={`edit-lead-${lead.lead_id}`}>
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => onDelete(lead.lead_id)}
              className="text-red-600"
              data-testid={`delete-lead-${lead.lead_id}`}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Contact Info */}
      <div className="space-y-1 mb-3">
        {lead.email && (
          <div className="flex items-center gap-2 text-sm text-[#57534E]">
            <Mail className="w-3.5 h-3.5 text-[#A8A29E]" />
            <span className="truncate">{lead.email}</span>
          </div>
        )}
        {lead.phone && (
          <div className="flex items-center gap-2 text-sm text-[#57534E]">
            <Phone className="w-3.5 h-3.5 text-[#A8A29E]" />
            <span>{lead.phone}</span>
          </div>
        )}
      </div>

      {/* Status Row - Single badge based on contact_status */}
      <div className="flex items-center flex-wrap gap-2 mb-3">
        {/* Contact Status Badge - Only show ONE */}
        {isContacted ? (
          <Badge 
            className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 whitespace-nowrap"
            data-testid={`contact-status-badge-${lead.lead_id}`}
          >
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Contacted
          </Badge>
        ) : (
          <Badge 
            className="bg-blue-100 text-blue-700 hover:bg-blue-100 cursor-pointer whitespace-nowrap"
            onClick={handleMarkContacted}
            data-testid={`contact-status-badge-${lead.lead_id}`}
          >
            <Circle className="w-3 h-3 mr-1" />
            New - Click to mark contacted
          </Badge>
        )}
        
        {/* Follow-up urgency badge */}
        {getFollowUpBadge()}
        
        {/* Situation badge */}
        {lead.situation && (
          <Badge variant="outline" className="text-[#57534E] whitespace-nowrap">
            {lead.situation}
          </Badge>
        )}
        
        {/* Lead type badge */}
        {lead.lead_type && (
          <Badge variant="outline" className="border-[#0F4C3A] text-[#0F4C3A] whitespace-nowrap">
            {lead.lead_type}
          </Badge>
        )}
        
        {/* Temperature badge */}
        {lead.lead_temperature && (
          <Badge className={`whitespace-nowrap ${lead.lead_temperature === 'Hot' ? 'bg-red-100 text-red-700 hover:bg-red-100' : lead.lead_temperature === 'Warm' ? 'bg-amber-100 text-amber-700 hover:bg-amber-100' : 'bg-blue-100 text-blue-700 hover:bg-blue-100'}`}>
            {lead.lead_temperature}
          </Badge>
        )}
      </div>

      {/* Follow-up Date */}
      {lead.follow_up_date && (
        <div className="flex items-center gap-2 text-sm text-[#57534E] mb-3">
          <Calendar className="w-3.5 h-3.5 text-[#A8A29E]" />
          <span>Follow up: {format(new Date(lead.follow_up_date + "T00:00:00"), "MMM d, yyyy")}</span>
        </div>
      )}

      {/* Notes Preview */}
      {lead.notes && (
        <p className="text-sm text-[#A8A29E] line-clamp-2 mb-3">
          {lead.notes}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-2 border-t border-stone-100">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 h-9 rounded-xl text-[#0F4C3A] border-[#0F4C3A] hover:bg-[#E8F3F1]"
          onClick={() => onAISuggest(lead)}
          data-testid={`ai-suggest-btn-${lead.lead_id}`}
        >
          <Brain className="w-4 h-4 mr-1.5" />
          AI Suggest
        </Button>
        
        {/* Snooze button - only show for due today or overdue */}
        {isSnoozeEligible() && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-xl text-amber-600 border-amber-300 hover:bg-amber-50"
                data-testid={`snooze-btn-${lead.lead_id}`}
              >
                <AlarmClock className="w-4 h-4 mr-1" />
                Snooze
                <ChevronDown className="w-3 h-3 ml-1" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              <DropdownMenuItem 
                onClick={() => handleSnooze("1_hour")}
                data-testid={`snooze-1h-${lead.lead_id}`}
              >
                <Clock className="w-4 h-4 mr-2" />
                1 hour
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => handleSnooze("4_hours")}
                data-testid={`snooze-4h-${lead.lead_id}`}
              >
                <Clock className="w-4 h-4 mr-2" />
                4 hours
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => handleSnooze("tomorrow")}
                data-testid={`snooze-tomorrow-${lead.lead_id}`}
              >
                <Calendar className="w-4 h-4 mr-2" />
                Tomorrow morning
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        
        {/* Only show Mark Contacted button if not already contacted */}
        {!isContacted && (
          <Button
            size="sm"
            className="h-9 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white"
            onClick={handleMarkContacted}
            data-testid={`mark-contacted-btn-${lead.lead_id}`}
          >
            <CheckCircle2 className="w-4 h-4 mr-1.5" />
            Mark Contacted
          </Button>
        )}
      </div>
    </motion.div>
  );
};

export default LeadCard;
