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
  Check, 
  X, 
  Menu, 
  Save,
  Link,
  Unlink,
  AlertCircle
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

  // Check for Gmail connection status from URL params
  useEffect(() => {
    const gmailStatus = searchParams.get("gmail");
    if (gmailStatus === "connected") {
      toast.success("Gmail connected successfully!");
      // Clear the URL param
      navigate("/settings", { replace: true });
    } else if (gmailStatus === "error") {
      toast.error("Failed to connect Gmail. Please try again.");
      navigate("/settings", { replace: true });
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

  const handleConnectGmail = async () => {
    try {
      const response = await axios.get(`${API}/gmail/auth-url`, { withCredentials: true });
      window.location.href = response.data.auth_url;
    } catch (error) {
      if (error.response?.status === 400) {
        toast.error("Gmail integration not configured. Contact support.");
      } else {
        toast.error("Failed to start Gmail connection");
      }
    }
  };

  const handleDisconnectGmail = async () => {
    try {
      await axios.delete(`${API}/gmail/disconnect`, { withCredentials: true });
      toast.success("Gmail disconnected");
      fetchProfile();
    } catch (error) {
      toast.error("Failed to disconnect Gmail");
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
        <Sidebar user={user} onAddLead={() => navigate("/leads")} />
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
              {profile?.gmail_connected ? (
                <Badge className="bg-green-100 text-green-700">
                  <Check className="w-3 h-3 mr-1" />
                  Connected
                </Badge>
              ) : (
                <Badge className="bg-stone-100 text-stone-600">
                  Not Connected
                </Badge>
              )}
            </div>

            <Separator className="my-4" />

            {profile?.gmail_connected ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-4 bg-green-50 rounded-xl">
                  <Mail className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="font-medium text-green-700">Gmail is connected</p>
                    <p className="text-sm text-green-600">You can send emails directly from AI suggestions</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={handleDisconnectGmail}
                  className="h-10 rounded-xl border-red-200 text-red-600 hover:bg-red-50"
                  data-testid="disconnect-gmail-btn"
                >
                  <Unlink className="w-4 h-4 mr-2" />
                  Disconnect Gmail
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-xl">
                  <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-700">Gmail not connected</p>
                    <p className="text-sm text-amber-600">
                      Connect your Gmail to send follow-up emails directly from NudgeLead. 
                      You can still copy and paste messages without connecting.
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handleConnectGmail}
                  className="h-11 px-6 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30]"
                  data-testid="connect-gmail-btn"
                >
                  <Link className="w-4 h-4 mr-2" />
                  Connect Gmail Account
                </Button>
                <p className="text-xs text-[#A8A29E]">
                  We only request permission to send emails on your behalf. We never read your emails.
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
