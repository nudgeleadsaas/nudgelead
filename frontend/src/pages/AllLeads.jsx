import { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { LeadCard } from "@/components/LeadCard";
import { AIModal } from "@/components/AIModal";
import { LeadFormModal } from "@/components/LeadFormModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Filter, Users, Menu, X, Plus } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const STATUSES = ["All", "New", "Nurturing", "Active", "Closed"];
const TAGS = ["All", "Hot", "Cold", "Long-term"];

export const AllLeads = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const filterParam = searchParams.get("filter");
  const [user, setUser] = useState(location.state?.user || null);
  const [leads, setLeads] = useState([]);
  const [filteredLeads, setFilteredLeads] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [tagFilter, setTagFilter] = useState("All");
  const [selectedLead, setSelectedLead] = useState(null);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [gmailConnected, setGmailConnected] = useState(false);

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

  // Fetch all leads
  const fetchLeads = async () => {
    try {
      const response = await axios.get(`${API}/leads`, { withCredentials: true });
      setLeads(response.data);
      setFilteredLeads(response.data);
    } catch (error) {
      toast.error("Failed to load leads");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchLeads();
    }
  }, [user]);

  // Filter leads
  useEffect(() => {
    let filtered = [...leads];
    
    // Deep-link filter: ?filter=needs_follow_up
    if (filterParam === "needs_follow_up") {
      const today = new Date().toISOString().slice(0, 10);
      filtered = filtered.filter(
        (lead) => lead.follow_up_date && lead.follow_up_date < today
      );
    }
    
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(lead => 
        `${lead.first_name} ${lead.last_name}`.toLowerCase().includes(query) ||
        lead.email?.toLowerCase().includes(query) ||
        lead.phone?.includes(query) ||
        lead.notes?.toLowerCase().includes(query)
      );
    }
    
    // Status filter
    if (statusFilter !== "All") {
      filtered = filtered.filter(lead => lead.status === statusFilter);
    }
    
    // Tag filter
    if (tagFilter !== "All") {
      filtered = filtered.filter(lead => lead.tags?.includes(tagFilter));
    }
    
    // Sort by follow_up_date, then by created_at
    filtered.sort((a, b) => {
      if (a.follow_up_date && b.follow_up_date) {
        return a.follow_up_date.localeCompare(b.follow_up_date);
      }
      if (a.follow_up_date) return -1;
      if (b.follow_up_date) return 1;
      return b.created_at.localeCompare(a.created_at);
    });
    
    setFilteredLeads(filtered);
  }, [leads, searchQuery, statusFilter, tagFilter, filterParam]);

  const handleViewLead = (lead) => {
    navigate(`/app/leads/${lead.lead_id}`);
  };

  const handleAISuggest = (lead) => {
    setSelectedLead(lead);
    setIsAIModalOpen(true);
  };

  const handleQuickUpdate = async (lead, field, value) => {
    try {
      await axios.put(`${API}/leads/${lead.lead_id}`, {
        [field]: value
      }, { withCredentials: true });
      toast.success("Lead updated");
      fetchLeads();
    } catch (error) {
      toast.error("Failed to update lead");
    }
  };

  const handleLeadUpdate = (updatedLead) => {
    // Refresh leads to reflect changes
    fetchLeads();
  };

  const handleAddLead = () => {
    setEditingLead(null);
    setIsLeadModalOpen(true);
  };

  const handleEditLead = (lead) => {
    setEditingLead(lead);
    setIsLeadModalOpen(true);
  };

  const handleDeleteLead = async (leadId) => {
    if (!window.confirm("Are you sure you want to delete this lead?")) {
      return;
    }
    
    try {
      await axios.delete(`${API}/leads/${leadId}`, { withCredentials: true });
      toast.success("Lead deleted successfully");
      fetchLeads();
    } catch (error) {
      console.error("Error deleting lead:", error);
      toast.error("Failed to delete lead");
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">Loading leads...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex" data-testid="all-leads-page">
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
        <Sidebar user={user} onAddLead={handleAddLead} />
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
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center justify-between mb-2">
              <h1 className="text-3xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                All Leads
              </h1>
              <Button
                onClick={handleAddLead}
                className="h-11 px-6 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold lg:hidden"
                data-testid="mobile-add-lead-btn"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Lead
              </Button>
            </div>
            <p className="text-[#57534E]">
              {filterParam === "needs_follow_up"
                ? `${filteredLeads.length} leads need follow-up`
                : `${leads.length} total leads in your pipeline`}
            </p>
          </motion.div>

          {/* Filters */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-xl p-4 border border-stone-100 shadow-soft mb-6"
          >
            <div className="flex flex-col lg:flex-row gap-4">
              {/* Search */}
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8A29E]" />
                <Input
                  placeholder="Search leads by name, email, phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-11 rounded-xl bg-stone-50 border-stone-200"
                  data-testid="search-leads-input"
                />
              </div>
              
              {/* Status Filter */}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full lg:w-[160px] h-11 rounded-xl bg-stone-50 border-stone-200" data-testid="status-filter">
                  <Filter className="w-4 h-4 mr-2 text-[#A8A29E]" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              {/* Tag Filter */}
              <Select value={tagFilter} onValueChange={setTagFilter}>
                <SelectTrigger className="w-full lg:w-[160px] h-11 rounded-xl bg-stone-50 border-stone-200" data-testid="tag-filter">
                  <SelectValue placeholder="Tag" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {TAGS.map((tag) => (
                    <SelectItem key={tag} value={tag}>{tag}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Active Filters */}
            {(statusFilter !== "All" || tagFilter !== "All" || searchQuery) && (
              <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-stone-100">
                <span className="text-sm text-[#A8A29E]">Active filters:</span>
                {statusFilter !== "All" && (
                  <Badge 
                    variant="secondary" 
                    className="bg-[#E8F3F1] text-[#0F4C3A] cursor-pointer"
                    onClick={() => setStatusFilter("All")}
                  >
                    Status: {statusFilter} ×
                  </Badge>
                )}
                {tagFilter !== "All" && (
                  <Badge 
                    variant="secondary" 
                    className="bg-[#E8F3F1] text-[#0F4C3A] cursor-pointer"
                    onClick={() => setTagFilter("All")}
                  >
                    Tag: {tagFilter} ×
                  </Badge>
                )}
                {searchQuery && (
                  <Badge 
                    variant="secondary" 
                    className="bg-[#E8F3F1] text-[#0F4C3A] cursor-pointer"
                    onClick={() => setSearchQuery("")}
                  >
                    Search: "{searchQuery}" ×
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStatusFilter("All");
                    setTagFilter("All");
                    setSearchQuery("");
                  }}
                  className="text-[#A8A29E] hover:text-[#57534E]"
                >
                  Clear all
                </Button>
              </div>
            )}
          </motion.div>

          {/* Leads List */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="space-y-4"
          >
            {filteredLeads.length > 0 ? (
              filteredLeads.map((lead, index) => (
                <motion.div
                  key={lead.lead_id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <LeadCard
                    lead={lead}
                    onView={handleViewLead}
                    onEdit={handleEditLead}
                    onDelete={handleDeleteLead}
                    onAISuggest={handleAISuggest}
                    onQuickUpdate={handleQuickUpdate}
                    onLeadUpdate={handleLeadUpdate}
                    onRefresh={fetchLeads}
                  />
                </motion.div>
              ))
            ) : (
              <div className="bg-white rounded-2xl p-12 border border-stone-100 shadow-soft text-center">
                <Users className="w-12 h-12 mx-auto mb-4 text-[#A8A29E]" />
                {leads.length === 0 ? (
                  <>
                    <h3 className="text-lg font-semibold text-[#1C1917] mb-2">No leads yet</h3>
                    <p className="text-[#57534E] mb-4">Add your first lead to get started</p>
                    <Button
                      onClick={handleAddLead}
                      className="h-11 px-6 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30]"
                    >
                      Add Your First Lead
                    </Button>
                  </>
                ) : (
                  <>
                    <h3 className="text-lg font-semibold text-[#1C1917] mb-2">No matching leads</h3>
                    <p className="text-[#57534E]">Try adjusting your filters or search query</p>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </div>
      </main>

      {/* AI Modal */}
      <AIModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        lead={selectedLead}
        onReschedule={() => {}}
        gmailConnected={gmailConnected}
        onLeadUpdated={() => fetchLeads()}
      />

      {/* Lead Form Modal */}
      <LeadFormModal
        isOpen={isLeadModalOpen}
        onClose={() => setIsLeadModalOpen(false)}
        lead={editingLead}
        onSuccess={fetchLeads}
      />
    </div>
  );
};

export default AllLeads;
