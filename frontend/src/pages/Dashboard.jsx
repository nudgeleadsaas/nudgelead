import { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { LeadCard } from "@/components/LeadCard";
import { AIModal } from "@/components/AIModal";
import { LeadFormModal } from "@/components/LeadFormModal";
import { FISCard } from "@/components/FISCard";
import { MomentumCard } from "@/components/MomentumCard";
import { MomentumSession } from "@/components/MomentumSession";
import { 
  OnboardingWelcome, 
  OnboardingReminderBanner, 
  DemoCompletionModal,
  useOnboarding 
} from "@/components/Onboarding";
import { SmsOptIn } from "@/components/SmsOptIn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AlertCircle, Bell, CalendarDays, TrendingUp, Users, CalendarIcon, Menu, X } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Dashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(location.state?.user || null);
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState(null);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(null);
  const [showReschedule, setShowReschedule] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [isMomentumSessionOpen, setIsMomentumSessionOpen] = useState(false);
  
  // Onboarding state
  const { 
    status: onboardingStatus, 
    loading: onboardingLoading,
    createDemoLeads,
    completeDemoSession,
    skipOnboarding,
    fetchStatus: fetchOnboardingStatus
  } = useOnboarding();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showSmsOptIn, setShowSmsOptIn] = useState(false);
  const [onboardingSetupLoading, setOnboardingSetupLoading] = useState(false);
  const [showDemoCompletion, setShowDemoCompletion] = useState(false);
  const [dismissedReminderBanner, setDismissedReminderBanner] = useState(false);

  // Check for Gmail connection status from URL params
  useEffect(() => {
    const gmailStatus = searchParams.get("gmail");
    const momentumStart = searchParams.get("momentum");
    
    if (gmailStatus === "connected") {
      toast.success("Gmail connected successfully!");
      setGmailConnected(true);
      navigate("/app/dashboard", { replace: true });
    } else if (gmailStatus === "error") {
      toast.error("Failed to connect Gmail. Please try again.");
      navigate("/app/dashboard", { replace: true });
    }
    
    // Auto-start momentum session if triggered from email
    if (momentumStart === "start") {
      setIsMomentumSessionOpen(true);
      navigate("/app/dashboard", { replace: true });
    }
  }, [searchParams, navigate]);

  // Handle deep link from email (mark as contacted)
  useEffect(() => {
    const handleDeepLink = async () => {
      const leadId = searchParams.get("lead");
      const action = searchParams.get("action");
      
      if (leadId && action === "contacted") {
        try {
          const response = await axios.post(
            `${API}/leads/${leadId}/mark-contacted`,
            {},
            { withCredentials: true }
          );
          toast.success(response.data.message);
          // Clear URL params
          navigate("/app/dashboard", { replace: true });
          // Refresh dashboard
          fetchDashboard();
        } catch (error) {
          toast.error("Failed to mark lead as contacted");
          navigate("/app/dashboard", { replace: true });
        }
      } else if (leadId && !action) {
        // Just open the lead view
        navigate(`/app/leads/${leadId}`, { replace: true });
      }
    };
    
    if (user && searchParams.get("lead")) {
      handleDeepLink();
    }
  }, [user, searchParams, navigate]);

  // Fetch user and profile - always fetch fresh user data for role updates
  useEffect(() => {
    const fetchUserAndProfile = async () => {
      try {
        // Always fetch fresh user data to ensure role is up to date
        const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(response.data);
        
        // Always fetch profile to get gmail_connected status
        const profileResponse = await axios.get(`${API}/profile`, { withCredentials: true });
        setGmailConnected(profileResponse.data.gmail_connected || false);
      } catch (error) {
        navigate("/", { replace: true });
      }
    };
    fetchUserAndProfile();
  }, [navigate]);

  // Fetch dashboard data
  const fetchDashboard = async () => {
    try {
      const response = await axios.get(`${API}/leads/dashboard`, { 
        withCredentials: true 
      });
      setDashboardData(response.data);
    } catch (error) {
      toast.error("Failed to load dashboard");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchDashboard();
    }
  }, [user]);

  // Check if we should show SMS opt-in or onboarding
  useEffect(() => {
    if (!onboardingLoading && !isLoading && dashboardData) {
      // Step 1: SMS opt-in (first-time users who haven't opted in)
      if (onboardingStatus.needs_onboarding && !onboardingStatus.sms_opt_in && !onboardingStatus.has_demo_leads) {
        setShowSmsOptIn(true);
        setShowOnboarding(false);
        return;
      }
      // Step 2: Onboarding demo (after SMS or for users who already opted in)
      if (onboardingStatus.needs_onboarding && !onboardingStatus.has_demo_leads) {
        setShowOnboarding(true);
      }
    }
  }, [onboardingLoading, isLoading, dashboardData, onboardingStatus]);

  // Handle starting the demo
  const handleStartDemo = async () => {
    setOnboardingSetupLoading(true);
    try {
      await createDemoLeads();
      setShowOnboarding(false);
      await fetchDashboard();
      toast.success("Demo leads created! Start your Momentum Session.");
      // Auto-open momentum session
      setTimeout(() => setIsMomentumSessionOpen(true), 500);
    } catch (error) {
      toast.error("Failed to set up demo. Please try again.");
    } finally {
      setOnboardingSetupLoading(false);
    }
  };

  // Handle SMS opt-in completion → proceed to onboarding demo
  const handleSmsComplete = () => {
    setShowSmsOptIn(false);
    setShowOnboarding(true);
    fetchOnboardingStatus();
  };


  // Handle skipping onboarding
  const handleSkipOnboarding = async () => {
    try {
      await skipOnboarding();
      setShowOnboarding(false);
      setIsLeadModalOpen(true); // Open add lead modal
      toast.success("Let's add your first lead!");
    } catch (error) {
      toast.error("Something went wrong.");
    }
  };

  // Handle demo momentum session completion
  const handleDemoSessionComplete = async () => {
    if (onboardingStatus.has_demo_leads) {
      await completeDemoSession();
      setShowDemoCompletion(true);
    }
  };

  // Handle closing demo completion modal
  const handleCloseDemoCompletion = () => {
    setShowDemoCompletion(false);
    fetchDashboard();
    fetchOnboardingStatus();
  };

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
      fetchDashboard();
    } catch (error) {
      toast.error("Failed to update lead");
    }
  };

  const handleLeadUpdate = (updatedLead) => {
    // Refresh dashboard to reflect changes
    fetchDashboard();
  };

  const handleReschedule = (lead) => {
    setSelectedLead(lead);
    setShowReschedule(true);
  };

  const confirmReschedule = async () => {
    if (!rescheduleDate || !selectedLead) return;
    
    try {
      await axios.put(`${API}/leads/${selectedLead.lead_id}`, {
        follow_up_date: format(rescheduleDate, "yyyy-MM-dd")
      }, { withCredentials: true });
      toast.success("Follow-up rescheduled");
      setShowReschedule(false);
      setIsAIModalOpen(false);
      setRescheduleDate(null);
      fetchDashboard();
    } catch (error) {
      toast.error("Failed to reschedule");
    }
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
      fetchDashboard();
    } catch (error) {
      console.error("Error deleting lead:", error);
      toast.error("Failed to delete lead");
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">Loading dashboard...</div>
      </div>
    );
  }

  const stats = dashboardData?.stats || { total: 0, overdue_count: 0, today_count: 0, upcoming_count: 0 };

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex" data-testid="dashboard-page">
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
        <div className="max-w-6xl mx-auto">
          {/* SMS Opt-In Screen (first-time users) */}
          {showSmsOptIn && (
            <div className="py-12">
              <SmsOptIn onComplete={handleSmsComplete} />
            </div>
          )}

          {/* Onboarding Welcome Screen */}
          {showOnboarding && !showSmsOptIn && (
            <div className="py-12">
              <OnboardingWelcome 
                onStartDemo={handleStartDemo}
                onSkip={handleSkipOnboarding}
                isLoading={onboardingSetupLoading}
              />
            </div>
          )}

          {/* Onboarding Reminder Banner */}
          {!showOnboarding && onboardingStatus.show_reminder_banner && !dismissedReminderBanner && (
            <OnboardingReminderBanner 
              onStartSession={() => setIsMomentumSessionOpen(true)}
              onDismiss={() => setDismissedReminderBanner(true)}
            />
          )}

          {/* Demo Completion Modal */}
          <DemoCompletionModal 
            isOpen={showDemoCompletion}
            onAddLead={() => {
              handleCloseDemoCompletion();
              setIsLeadModalOpen(true);
            }}
            onClose={handleCloseDemoCompletion}
          />

          {/* Regular Dashboard Content */}
          {!showOnboarding && (
            <>
              {/* Header */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8"
              >
                <h1 className="text-3xl font-bold text-[#1C1917] mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Good {getTimeOfDay()}, {user.name?.split(' ')[0]}!
                </h1>
                <p className="text-[#57534E]">Here's what needs your attention today.</p>
              </motion.div>

              {/* Momentum Mode Card */}
              <MomentumCard onStartSession={() => setIsMomentumSessionOpen(true)} />

          {/* Top Row: FIS Card + Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-8">
            {/* FIS Card - Takes 4 columns on large screens */}
            <div className="lg:col-span-4">
              <FISCard />
            </div>
            
            {/* Stats Grid - Takes 8 columns on large screens */}
            <div className="lg:col-span-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard 
                icon={AlertCircle} 
                label="At Risk" 
                value={stats.overdue_count}
                color="text-[#D97757]"
                bgColor="bg-orange-50"
              />
              <StatCard 
                icon={Bell} 
                label="Today" 
                value={stats.today_count}
                color="text-[#0F4C3A]"
                bgColor="bg-[#E8F3F1]"
              />
              <StatCard 
                icon={CalendarDays} 
                label="Upcoming" 
                value={stats.upcoming_count}
                color="text-blue-600"
                bgColor="bg-blue-50"
              />
              <StatCard 
                icon={Users} 
                label="Total Leads" 
                value={stats.total}
                color="text-[#57534E]"
                bgColor="bg-stone-100"
              />
            </div>
          </div>

          {/* Bento Grid Layout */}
          <div className="bento-grid-dashboard">
            {/* Leads at Risk Section */}
            {dashboardData?.overdue?.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bento-span-2 bg-white rounded-2xl p-6 border border-stone-100 shadow-soft"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-[#D97757]" />
                  </div>
                  <div>
                    <h2 className="font-bold text-lg text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                      Leads at Risk
                    </h2>
                    <p className="text-sm text-[#A8A29E]">{dashboardData.overdue.length} leads are at risk of going cold</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {dashboardData.overdue.slice(0, 5).map((lead) => (
                    <LeadCard
                      key={lead.lead_id}
                      lead={lead}
                      urgency="overdue"
                      onEdit={handleEditLead}
                      onDelete={handleDeleteLead}
                      onAISuggest={handleAISuggest}
                      onRefresh={fetchDashboard}
                    />
                  ))}
                  {dashboardData.overdue.length > 5 && (
                    <Button
                      variant="ghost"
                      className="w-full text-[#0F4C3A]"
                      onClick={() => navigate("/app/leads")}
                    >
                      View all {dashboardData.overdue.length} at-risk leads
                    </Button>
                  )}
                </div>
              </motion.div>
            )}

            {/* Today's Nudges */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className={`${!dashboardData?.overdue?.length ? 'bento-span-2' : ''} bg-white rounded-2xl p-6 border border-stone-100 shadow-soft`}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#E8F3F1] flex items-center justify-center">
                  <Bell className="w-5 h-5 text-[#0F4C3A]" />
                </div>
                <div>
                  <h2 className="font-bold text-lg text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                    Today's Nudges
                  </h2>
                  <p className="text-sm text-[#A8A29E]">
                    {dashboardData?.today?.length || 0} follow-ups scheduled
                  </p>
                </div>
              </div>
              
              {dashboardData?.today?.length > 0 ? (
                <div className="space-y-3">
                  {dashboardData.today.map((lead) => (
                    <LeadCard
                      key={lead.lead_id}
                      lead={lead}
                      urgency="today"
                      onEdit={handleEditLead}
                      onDelete={handleDeleteLead}
                      onAISuggest={handleAISuggest}
                      onRefresh={fetchDashboard}
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-[#A8A29E]">
                  <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>No follow-ups scheduled for today</p>
                  <Button
                    variant="link"
                    className="text-[#0F4C3A] mt-2"
                    onClick={() => navigate("/app/leads")}
                  >
                    Schedule some follow-ups
                  </Button>
                </div>
              )}
            </motion.div>

            {/* Upcoming */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                  <CalendarDays className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h2 className="font-bold text-lg text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                    Coming Up
                  </h2>
                  <p className="text-sm text-[#A8A29E]">Next {dashboardData?.upcoming?.length || 0} follow-ups</p>
                </div>
              </div>
              
              {dashboardData?.upcoming?.length > 0 ? (
                <div className="space-y-3">
                  {dashboardData.upcoming.slice(0, 4).map((lead) => (
                    <LeadCard
                      key={lead.lead_id}
                      lead={lead}
                      urgency="upcoming"
                      onEdit={handleEditLead}
                      onDelete={handleDeleteLead}
                      onAISuggest={handleAISuggest}
                      onRefresh={fetchDashboard}
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-[#A8A29E]">
                  <CalendarDays className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>No upcoming follow-ups</p>
                </div>
              )}
            </motion.div>
          </div>

          {/* Empty State */}
          {stats.total === 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-2xl p-12 border border-stone-100 shadow-soft text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#E8F3F1] flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-[#0F4C3A]" />
              </div>
              <h3 className="text-xl font-bold text-[#1C1917] mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Add Your First Lead
              </h3>
              <p className="text-[#57534E] mb-6 max-w-md mx-auto">
                Start building your pipeline by adding leads. We'll help you stay on top of follow-ups with smart reminders and AI suggestions.
              </p>
              <Button
                onClick={handleAddLead}
                className="h-12 px-8 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
                data-testid="empty-add-lead-btn"
              >
                Add Your First Lead
              </Button>
            </motion.div>
          )}
            </>
          )}
        </div>
      </main>

      {/* AI Modal */}
      <AIModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        lead={selectedLead}
        onReschedule={handleReschedule}
        gmailConnected={gmailConnected}
        onLeadUpdated={() => fetchDashboard()}
      />

      {/* Lead Form Modal */}
      <LeadFormModal
        isOpen={isLeadModalOpen}
        onClose={() => setIsLeadModalOpen(false)}
        lead={editingLead}
        onSuccess={fetchDashboard}
      />

      {/* Reschedule Popover */}
      <Popover open={showReschedule} onOpenChange={setShowReschedule}>
        <PopoverContent className="w-auto p-4 rounded-xl" align="center">
          <div className="space-y-4">
            <h3 className="font-semibold text-[#1C1917]">Reschedule Follow-up</h3>
            <Calendar
              mode="single"
              selected={rescheduleDate}
              onSelect={setRescheduleDate}
              disabled={(date) => date < new Date()}
              initialFocus
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowReschedule(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={confirmReschedule}
                disabled={!rescheduleDate}
                className="flex-1 bg-[#0F4C3A] hover:bg-[#0d3f30]"
              >
                Confirm
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* Momentum Session */}
      <MomentumSession
        isOpen={isMomentumSessionOpen}
        onClose={() => setIsMomentumSessionOpen(false)}
        onComplete={() => fetchDashboard()}
        onDemoComplete={handleDemoSessionComplete}
      />
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, color, bgColor }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className="bg-white rounded-xl p-4 border border-stone-100 shadow-soft"
  >
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg ${bgColor} flex items-center justify-center`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div>
        <p className="text-2xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
          {value}
        </p>
        <p className="text-xs text-[#A8A29E]">{label}</p>
      </div>
    </div>
  </motion.div>
);

const getTimeOfDay = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
};

export default Dashboard;
