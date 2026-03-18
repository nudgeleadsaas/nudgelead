import { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Settings as SettingsIcon, 
  Mail, 
  X, 
  Menu, 
  Save
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Settings = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [user, setUser] = useState(location.state?.user || null);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [signature, setSignature] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isSavingPhone, setIsSavingPhone] = useState(false);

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
      setSignature(response.data.signature || "");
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
    }
  }, [user]);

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

  const handleSaveSignature = async () => {
    setIsSaving(true);
    try {
      await axios.put(`${API}/profile/signature`, {
        signature: signature
      }, { withCredentials: true });
      toast.success("Signature saved!");
    } catch (error) {
      toast.error("Failed to save signature");
    } finally {
      setIsSaving(false);
    }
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

          {/* Email Signature Section */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft mb-6"
          >
            <h2 className="font-semibold text-lg text-[#1C1917] mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Email Signature
            </h2>
            <p className="text-sm text-[#57534E] mb-4">
              This signature will be added to emails sent via Gmail. You can use HTML formatting.
            </p>
            
            <div className="space-y-4">
              <Textarea
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder={`Best regards,\n${profile?.name}\nReal Estate Agent\n(555) 123-4567`}
                className="min-h-[150px] rounded-xl bg-stone-50 border-stone-200 font-mono text-sm"
                data-testid="signature-textarea"
              />
              
              <div className="flex items-center justify-between">
                <div className="text-xs text-[#A8A29E]">
                  Tip: Use HTML tags like &lt;b&gt;bold&lt;/b&gt; or &lt;br&gt; for line breaks
                </div>
                <Button
                  onClick={handleSaveSignature}
                  disabled={isSaving}
                  className="h-10 px-6 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30]"
                  data-testid="save-signature-btn"
                >
                  {isSaving ? (
                    "Saving..."
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Signature
                    </>
                  )}
                </Button>
              </div>

              {/* Signature Preview */}
              {signature && (
                <div className="mt-4 p-4 bg-stone-50 rounded-xl">
                  <Label className="text-[#A8A29E] text-xs mb-2 block">Preview</Label>
                  <div 
                    className="text-sm text-[#1C1917]"
                    dangerouslySetInnerHTML={{ __html: signature.replace(/\n/g, '<br>') }}
                  />
                </div>
              )}
            </div>
          </motion.div>

          {/* Gmail Integration Section */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl p-6 border border-stone-100 shadow-soft"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-semibold text-lg text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Gmail Integration
                </h2>
                <p className="text-sm text-[#57534E]">
                  Send emails directly from NudgeLead using your Gmail account
                </p>
              </div>
              <Badge className="bg-amber-100 text-amber-700 font-medium">
                Coming Soon
              </Badge>
            </div>

            <Separator className="my-4" />

            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl border border-amber-100">
                <Mail className="w-5 h-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-800">Gmail Integration Coming Soon</p>
                  <p className="text-sm text-amber-700 mt-1">
                    Send emails directly from NudgeLead using your Gmail account. 
                    No more copy-paste — just click and send.
                  </p>
                  <p className="text-xs text-amber-600 mt-2">
                    In the meantime, you can copy messages and paste them into your email app.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Settings;
