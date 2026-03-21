import { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  Settings as SettingsIcon, 
  X, 
  Menu,
  CreditCard,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ExternalLink
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { format, parseISO } from "date-fns";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Settings = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(location.state?.user || null);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  
  // Subscription state
  const [subscription, setSubscription] = useState(null);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true);
  const [isCanceling, setIsCanceling] = useState(false);
  const [isReactivating, setIsReactivating] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);

  // Check for Gmail connection status from URL params
  useEffect(() => {
    const gmailStatus = searchParams.get("gmail");
    if (gmailStatus === "connected") {
      toast.success("Gmail connected successfully!");
      // Clear the URL param
      navigate("/app/settings", { replace: true });
    } else if (gmailStatus === "error") {
      toast.error("Failed to connect Gmail. Please try again.");
      navigate("/app/settings", { replace: true });
    }
  }, [searchParams, navigate]);

  // Fetch user if not in state
  useEffect(() => {
    const fetchUser = async () => {
      if (!user) {
        try {
          const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
          setUser(response.data);
        } catch (error) {
          navigate("/", { replace: true });
        }
      }
    };
    fetchUser();
  }, [user, navigate]);

  // Fetch profile data
  const fetchProfile = async () => {
    try {
      const response = await axios.get(`${API}/profile`, { withCredentials: true });
      setProfile(response.data);
      setPhoneNumber(response.data.phone_number || "");
    } catch (error) {
      toast.error("Failed to load profile");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchProfile();
      fetchSubscription();
    }
  }, [user]);

  // Fetch subscription status
  const fetchSubscription = async () => {
    try {
      const response = await axios.get(`${API}/stripe/subscription/status`, { withCredentials: true });
      setSubscription(response.data);
    } catch (error) {
      // User may not have a subscription yet
      console.log("No subscription found or error:", error);
      setSubscription(null);
    } finally {
      setIsLoadingSubscription(false);
    }
  };

  // Sync subscription from Stripe (useful when local data is out of sync)
  const handleSyncSubscription = async () => {
    setIsLoadingSubscription(true);
    try {
      const response = await axios.post(`${API}/stripe/sync-subscription`, {}, { withCredentials: true });
      toast.success(response.data.message || "Subscription synced!");
      // Refetch subscription status
      await fetchSubscription();
    } catch (error) {
      const errorDetail = error.response?.data?.detail;
      if (errorDetail && errorDetail.includes("No Stripe")) {
        toast.error("No subscription found in your Stripe account");
      } else {
        toast.error(errorDetail || "Failed to sync subscription");
      }
      setIsLoadingSubscription(false);
    }
  };

  // Cancel subscription
  const handleCancelSubscription = async () => {
    setIsCanceling(true);
    try {
      const response = await axios.post(`${API}/stripe/cancel`, {}, { withCredentials: true });
      toast.success(response.data.message || "Subscription will be canceled at the end of your billing period");
      fetchSubscription();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to cancel subscription");
    } finally {
      setIsCanceling(false);
    }
  };

  // Reactivate subscription
  const handleReactivateSubscription = async () => {
    setIsReactivating(true);
    try {
      const response = await axios.post(`${API}/stripe/reactivate`, {}, { withCredentials: true });
      toast.success(response.data.message || "Subscription reactivated!");
      fetchSubscription();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to reactivate subscription");
    } finally {
      setIsReactivating(false);
    }
  };

  // Open Stripe customer portal
  const handleOpenPortal = async () => {
    setIsOpeningPortal(true);
    try {
      const response = await axios.post(`${API}/stripe/portal`, {
        return_url: window.location.href
      }, { withCredentials: true });
      
      const portalUrl = response.data.portal_url || response.data.url;
      if (portalUrl) {
        window.location.href = portalUrl;
      } else {
        toast.error("Unable to open billing portal");
        setIsOpeningPortal(false);
      }
    } catch (error) {
      const errorMessage = error.response?.data?.detail || "Failed to open billing portal";
      toast.error(errorMessage);
      setIsOpeningPortal(false);
    }
  };

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      return format(parseISO(dateString), "MMM d, yyyy");
    } catch {
      return dateString;
    }
  };

  // Get subscription status badge
  const getStatusBadge = () => {
    if (!subscription || !subscription.status || subscription.status === "none") return null;
    
    const status = subscription.status;
    const cancelAtPeriodEnd = subscription.cancel_at_period_end;
    
    if (cancelAtPeriodEnd) {
      return (
        <Badge className="bg-amber-100 text-amber-800 border-amber-200">
          <AlertTriangle className="w-3 h-3 mr-1" />
          Canceling
        </Badge>
      );
    }
    
    switch (status) {
      case "trialing":
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-200">
            <Calendar className="w-3 h-3 mr-1" />
            Free Trial
          </Badge>
        );
      case "active":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Active
          </Badge>
        );
      case "past_due":
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Past Due
          </Badge>
        );
      case "canceled":
        return (
          <Badge className="bg-stone-100 text-stone-600 border-stone-200">
            Canceled
          </Badge>
        );
      default:
        return (
          <Badge className="bg-stone-100 text-stone-600">
            {status}
          </Badge>
        );
    }
  };

  const formatPhone = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const handleSavePhone = async () => {
    const digits = phoneNumber.replace(/\D/g, "");
    if (digits.length < 10) { toast.error("Enter a valid phone number"); return; }
    setIsSavingPhone(true);
    try {
      await axios.post(`${API}/auth/sms-opt-in`, {
        phone_number: phoneNumber, sms_opt_in: true
      }, { withCredentials: true });
      toast.success("Phone number updated!");
    } catch { toast.error("Failed to save phone number"); }
    finally { setIsSavingPhone(false); }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex" data-testid="settings-page">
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
        <Sidebar user={user} onAddLead={() => navigate("/app/leads")} />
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
        <div className="max-w-3xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center gap-3 mb-2">
              <SettingsIcon className="w-8 h-8 text-[#0F4C3A]" />
              <h1 className="text-3xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Settings
              </h1>
            </div>
            <p className="text-[#57534E]">Manage your profile and email preferences</p>
          </motion.div>

          {/* Profile Section */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft mb-6"
          >
            <h2 className="font-semibold text-lg text-[#1C1917] mb-4" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Profile
            </h2>
            <div className="space-y-4">
              <div>
                <Label className="text-[#A8A29E] text-sm">Name</Label>
                <p className="text-[#1C1917] font-medium">{profile?.name}</p>
              </div>
              <div>
                <Label className="text-[#A8A29E] text-sm">Email</Label>
                <p className="text-[#1C1917] font-medium">{profile?.email}</p>
              </div>
            </div>
          </motion.div>

          {/* Phone & SMS Section */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft mb-6"
          >
            <h2 className="font-semibold text-lg text-[#1C1917] mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Phone & SMS Reminders
            </h2>
            <p className="text-sm text-[#57534E] mb-4">
              Receive text reminders when it's time to follow up with your leads.
            </p>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label className="text-[#A8A29E] text-sm mb-1">Phone Number</Label>
                <input
                  data-testid="settings-phone-input"
                  type="tel"
                  placeholder="(555) 123-4567"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(formatPhone(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-stone-200 focus:border-[#1f7a63] focus:ring-2 focus:ring-[#1f7a63]/20 outline-none text-sm bg-stone-50"
                />
              </div>
              <Button
                onClick={handleSavePhone}
                disabled={isSavingPhone || phoneNumber.replace(/\D/g, "").length < 10}
                className="h-10 px-5 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] disabled:opacity-40"
                data-testid="save-phone-btn"
              >
                {isSavingPhone ? "Saving..." : "Save"}
              </Button>
            </div>
            {profile?.sms_opt_in && (
              <p className="text-xs text-[#57534E] mt-3">SMS reminders are enabled. Reply STOP to any message to opt out.</p>
            )}
          </motion.div>

          {/* Subscription Management Section */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft mb-6"
            data-testid="subscription-section"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#0F4C3A]" />
                <h2 className="font-semibold text-lg text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Subscription
                </h2>
              </div>
              {getStatusBadge()}
            </div>

            {isLoadingSubscription ? (
              <div className="flex items-center justify-center py-8">
                <RefreshCw className="w-5 h-5 animate-spin text-[#0F4C3A]" />
              </div>
            ) : subscription && subscription.status && !["none", "canceled", "incomplete", "incomplete_expired"].includes(subscription.status) ? (
              <div className="space-y-4">
                {/* Subscription Details */}
                <div className="grid grid-cols-2 gap-4 p-4 bg-stone-50 rounded-xl">
                  <div>
                    <Label className="text-[#A8A29E] text-xs">Plan</Label>
                    <p className="text-[#1C1917] font-medium">
                      {subscription.plan_name || "NudgeLead Pro"}
                    </p>
                  </div>
                  <div>
                    <Label className="text-[#A8A29E] text-xs">Price</Label>
                    <p className="text-[#1C1917] font-medium">
                      ${subscription.amount ? (subscription.amount / 100).toFixed(2) : "29.00"}/month
                    </p>
                  </div>
                  {subscription.status === "trialing" && subscription.trial_end && (
                    <div className="col-span-2">
                      <Label className="text-[#A8A29E] text-xs">Trial Ends</Label>
                      <p className="text-[#1C1917] font-medium">
                        {formatDate(subscription.trial_end)}
                      </p>
                    </div>
                  )}
                  {subscription.current_period_end && (
                    <div className="col-span-2">
                      <Label className="text-[#A8A29E] text-xs">
                        {subscription.cancel_at_period_end ? "Access Until" : "Next Billing Date"}
                      </Label>
                      <p className="text-[#1C1917] font-medium">
                        {formatDate(subscription.current_period_end)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Cancel Warning Message */}
                {subscription.cancel_at_period_end && (
                  <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-amber-800 font-medium">Subscription Canceling</p>
                      <p className="text-amber-700 text-sm">
                        Your subscription will end on {formatDate(subscription.current_period_end)}. 
                        You'll retain access until then.
                      </p>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-2">
                  {/* Manage Billing Button */}
                  <Button
                    variant="outline"
                    onClick={handleOpenPortal}
                    disabled={isOpeningPortal}
                    className="flex items-center gap-2"
                    data-testid="manage-billing-btn"
                  >
                    {isOpeningPortal ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <ExternalLink className="w-4 h-4" />
                    )}
                    Manage Billing
                  </Button>

                  {/* Reactivate or Cancel Button */}
                  {subscription.cancel_at_period_end ? (
                    <Button
                      onClick={handleReactivateSubscription}
                      disabled={isReactivating}
                      className="bg-[#0F4C3A] hover:bg-[#0d3f30]"
                      data-testid="reactivate-btn"
                    >
                      {isReactivating ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Reactivating...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Reactivate Subscription
                        </>
                      )}
                    </Button>
                  ) : ["active", "trialing"].includes(subscription.status) ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                          data-testid="cancel-subscription-btn"
                        >
                          Cancel Subscription
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Cancel your subscription?</AlertDialogTitle>
                          <AlertDialogDescription className="space-y-2">
                            <p>
                              Are you sure you want to cancel? You'll lose access to:
                            </p>
                            <ul className="list-disc list-inside text-sm space-y-1">
                              <li>AI-powered follow-up suggestions</li>
                              <li>SMS reminders</li>
                              <li>Email notifications</li>
                              <li>Unlimited lead management</li>
                            </ul>
                            <p className="pt-2">
                              Your subscription will remain active until{" "}
                              <strong>{formatDate(subscription.current_period_end)}</strong>.
                            </p>
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep Subscription</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleCancelSubscription}
                            disabled={isCanceling}
                            className="bg-red-600 hover:bg-red-700"
                            data-testid="confirm-cancel-btn"
                          >
                            {isCanceling ? "Canceling..." : "Yes, Cancel"}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="text-center py-6">
                <p className="text-[#57534E] mb-4">No active subscription found.</p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Button
                    onClick={() => navigate("/pricing")}
                    className="bg-[#0F4C3A] hover:bg-[#0d3f30]"
                  >
                    View Plans
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleSyncSubscription}
                    disabled={isLoadingSubscription}
                    className="text-sm"
                    data-testid="sync-subscription-btn"
                  >
                    {isLoadingSubscription ? (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                        Syncing...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Sync from Stripe
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-xs text-[#A8A29E] mt-3">
                  If you have an active subscription but it's not showing, click "Sync from Stripe".
                </p>
              </div>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Settings;
