import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Bell, Users, Sparkles, ArrowRight, Mail, Lock, User } from "lucide-react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Landing = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  
  // Login form state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  
  // Register form state
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");

  // Check if already authenticated
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, { 
          withCredentials: true 
        });
        if (response.data?.user_id) {
          navigate("/dashboard", { replace: true });
        }
      } catch (error) {
        // Not authenticated, stay on landing
      } finally {
        setCheckingAuth(false);
      }
    };
    checkAuth();
  }, [navigate]);

  const handleGoogleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/auth/login`, {
        email: loginEmail,
        password: loginPassword
      }, { withCredentials: true });
      
      toast.success("Welcome back!");
      navigate("/dashboard", { state: { user: response.data } });
    } catch (error) {
      toast.error(error.response?.data?.detail || "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/auth/register`, {
        email: registerEmail,
        password: registerPassword,
        name: registerName
      }, { withCredentials: true });
      
      toast.success("Account created! Welcome to NudgeLead");
      navigate("/dashboard", { state: { user: response.data } });
    } catch (error) {
      toast.error(error.response?.data?.detail || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9] noise-overlay">
      {/* Header */}
      <header className="sticky-header px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img 
              src="https://customer-assets.emergentagent.com/job_nudgelead/artifacts/37b9q8cf_Photoroom_20260115_224810%20%281%29.PNG" 
              alt="NudgeLead" 
              className="w-10 h-10 rounded-xl object-contain"
            />
            <span className="font-bold text-xl tracking-tight text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
              NudgeLead
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Hero Content */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-8"
          >
            <div className="space-y-4">
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#E8F3F1] rounded-full text-[#0F4C3A] text-sm font-medium"
              >
                <Sparkles className="w-4 h-4" />
                AI-Powered Follow-ups
              </motion.div>
              
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Never Miss a{" "}
                <span className="text-[#0F4C3A]">Follow-Up</span>{" "}
                Again
              </h1>
              
              <p className="text-lg text-[#57534E] leading-relaxed max-w-lg">
                The lightweight AI assistant that reminds you when to reach out and suggests exactly what to say. Built for real estate agents who want results, not another heavy CRM.
              </p>
            </div>

            {/* Features */}
            <div className="grid gap-4">
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
                className="flex items-start gap-4 p-4 rounded-xl bg-white shadow-soft"
              >
                <div className="w-10 h-10 rounded-lg bg-[#E8F3F1] flex items-center justify-center flex-shrink-0">
                  <Bell className="w-5 h-5 text-[#0F4C3A]" />
                </div>
                <div>
                  <h3 className="font-semibold text-[#1C1917]">Smart Reminders</h3>
                  <p className="text-sm text-[#57534E]">See all your follow-ups at a glance. Never let a lead go cold.</p>
                </div>
              </motion.div>
              
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 }}
                className="flex items-start gap-4 p-4 rounded-xl bg-white shadow-soft"
              >
                <div className="w-10 h-10 rounded-lg bg-[#E8F3F1] flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-[#0F4C3A]" />
                </div>
                <div>
                  <h3 className="font-semibold text-[#1C1917]">AI Suggestions</h3>
                  <p className="text-sm text-[#57534E]">Get personalized message ideas based on lead context and timing.</p>
                </div>
              </motion.div>
              
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 }}
                className="flex items-start gap-4 p-4 rounded-xl bg-white shadow-soft"
              >
                <div className="w-10 h-10 rounded-lg bg-[#E8F3F1] flex items-center justify-center flex-shrink-0">
                  <Users className="w-5 h-5 text-[#0F4C3A]" />
                </div>
                <div>
                  <h3 className="font-semibold text-[#1C1917]">You Stay in Control</h3>
                  <p className="text-sm text-[#57534E]">Edit, copy, or discard AI suggestions. We never send messages automatically.</p>
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* Auth Form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Card className="bg-white rounded-2xl shadow-soft border-stone-100" data-testid="auth-card">
              <CardHeader className="space-y-2 pb-4">
                <CardTitle className="text-2xl font-bold text-center" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Get Started
                </CardTitle>
                <CardDescription className="text-center text-[#57534E]">
                  Start managing your leads smarter today
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Google Sign In */}
                <Button 
                  variant="outline" 
                  className="w-full h-12 rounded-xl border-stone-200 hover:bg-stone-50 font-medium"
                  onClick={handleGoogleLogin}
                  data-testid="google-login-btn"
                >
                  <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Continue with Google
                </Button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-stone-200" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-4 text-[#A8A29E]">Or continue with email</span>
                  </div>
                </div>

                <Tabs defaultValue="login" className="w-full">
                  <TabsList className="grid w-full grid-cols-2 mb-4 bg-stone-100 rounded-xl p-1">
                    <TabsTrigger 
                      value="login" 
                      className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm"
                      data-testid="login-tab"
                    >
                      Sign In
                    </TabsTrigger>
                    <TabsTrigger 
                      value="register" 
                      className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm"
                      data-testid="register-tab"
                    >
                      Sign Up
                    </TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="login">
                    <form onSubmit={handleLogin} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="login-email" className="text-[#57534E]">Email</Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8A29E]" />
                          <Input
                            id="login-email"
                            type="email"
                            placeholder="you@example.com"
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200 focus:ring-[#0F4C3A]/20"
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            required
                            data-testid="login-email-input"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="login-password" className="text-[#57534E]">Password</Label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8A29E]" />
                          <Input
                            id="login-password"
                            type="password"
                            placeholder="••••••••"
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200 focus:ring-[#0F4C3A]/20"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            required
                            data-testid="login-password-input"
                          />
                        </div>
                      </div>
                      <Button 
                        type="submit" 
                        className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold btn-press"
                        disabled={isLoading}
                        data-testid="login-submit-btn"
                      >
                        {isLoading ? "Signing in..." : "Sign In"}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </form>
                  </TabsContent>
                  
                  <TabsContent value="register">
                    <form onSubmit={handleRegister} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="register-name" className="text-[#57534E]">Full Name</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8A29E]" />
                          <Input
                            id="register-name"
                            type="text"
                            placeholder="John Smith"
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200 focus:ring-[#0F4C3A]/20"
                            value={registerName}
                            onChange={(e) => setRegisterName(e.target.value)}
                            required
                            data-testid="register-name-input"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="register-email" className="text-[#57534E]">Email</Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8A29E]" />
                          <Input
                            id="register-email"
                            type="email"
                            placeholder="you@example.com"
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200 focus:ring-[#0F4C3A]/20"
                            value={registerEmail}
                            onChange={(e) => setRegisterEmail(e.target.value)}
                            required
                            data-testid="register-email-input"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="register-password" className="text-[#57534E]">Password</Label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A8A29E]" />
                          <Input
                            id="register-password"
                            type="password"
                            placeholder="••••••••"
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200 focus:ring-[#0F4C3A]/20"
                            value={registerPassword}
                            onChange={(e) => setRegisterPassword(e.target.value)}
                            required
                            minLength={6}
                            data-testid="register-password-input"
                          />
                        </div>
                      </div>
                      <Button 
                        type="submit" 
                        className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold btn-press"
                        disabled={isLoading}
                        data-testid="register-submit-btn"
                      >
                        {isLoading ? "Creating account..." : "Create Account"}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>

                <p className="text-xs text-center text-[#A8A29E]">
                  By continuing, you agree to our Terms of Service and Privacy Policy.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-stone-100">
        <div className="max-w-7xl mx-auto text-center text-sm text-[#A8A29E]">
          © 2024 NudgeLead. Built for agents who close deals.
        </div>
      </footer>
    </div>
  );
};

export default Landing;
