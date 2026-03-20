import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { trackStartTrial, trackSignup } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Check,
  Sparkles,
  Zap,
  Shield,
  Clock,
  ArrowRight,
  Loader2,
  Crown,
  X,
  Mail,
  Lock,
  User
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL;

const PricingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [plan, setPlan] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [authTab, setAuthTab] = useState("signup");
  
  // Form states
  const [signupForm, setSignupForm] = useState({ name: "", email: "", password: "" });
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });

  // Check for return from Stripe
  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (sessionId) {
      pollPaymentStatus(sessionId);
    }
  }, [searchParams]);

  // Fetch subscription status and plan
  useEffect(() => {
    fetchSubscriptionStatus();
    fetchPlan();
  }, []);

  const fetchSubscriptionStatus = async () => {
    try {
      const response = await axios.get(`${API}/api/stripe/subscription/status`, {
        withCredentials: true
      });
      setSubscriptionStatus(response.data);
      // Check if user is actually logged in by trying to get auth status
      try {
        await axios.get(`${API}/api/auth/me`, { withCredentials: true });
        setIsLoggedIn(true);
      } catch {
        setIsLoggedIn(false);
      }
    } catch (error) {
      setSubscriptionStatus({ is_active: false, status: "none" });
      setIsLoggedIn(false);
    }
  };

  const fetchPlan = async () => {
    try {
      const response = await axios.get(`${API}/api/stripe/plans`);
      if (response.data.plans && response.data.plans.length > 0) {
        setPlan(response.data.plans[0]);
      }
    } catch (error) {
      console.error("Failed to fetch plans:", error);
    }
  };

  const pollPaymentStatus = async (sessionId, attempts = 0) => {
    const maxAttempts = 15;
    const pollInterval = 2000;

    if (attempts >= maxAttempts) {
      toast.error("Payment status check timed out. Please check your email for confirmation.");
      setCheckingStatus(false);
      return;
    }

    setCheckingStatus(true);

    try {
      const response = await axios.get(`${API}/api/stripe/checkout/status/${sessionId}`, {
        withCredentials: true
      });

      if (response.data.payment_status === "paid") {
        toast.success("Welcome to NudgeLead Pro! Your 14-day trial has started.");
        setCheckingStatus(false);
        
        // If user data returned (from signup flow), auto-login
        if (response.data.user) {
          // Store session and redirect to dashboard
          navigate("/app/dashboard", { replace: true });
        } else {
          fetchSubscriptionStatus();
          navigate("/pricing", { replace: true });
        }
        return;
      } else if (response.data.status === "expired") {
        toast.error("Payment session expired. Please try again.");
        setCheckingStatus(false);
        navigate("/pricing", { replace: true });
        return;
      }

      // Continue polling
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), pollInterval);
    } catch (error) {
      console.error("Error checking payment status:", error);
      // Continue polling on error
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), pollInterval);
    }
  };

  // Signup + Checkout flow for new users
  const handleSignupAndCheckout = async (e) => {
    e.preventDefault();
    
    if (!signupForm.name || !signupForm.email || !signupForm.password) {
      toast.error("Please fill in all fields");
      return;
    }
    
    if (signupForm.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    
    setIsLoading(true);
    try {
      const originUrl = window.location.origin;
      trackStartTrial();
      const response = await axios.post(`${API}/api/stripe/signup-checkout`, {
        name: signupForm.name,
        email: signupForm.email,
        password: signupForm.password,
        plan_id: "monthly",
        origin_url: originUrl
      });

      // Redirect to Stripe Checkout
      window.location.href = response.data.checkout_url;
    } catch (error) {
      console.error("Signup checkout error:", error);
      if (error.response?.data?.detail) {
        toast.error(error.response.data.detail);
      } else {
        toast.error("Failed to start checkout. Please try again.");
      }
      setIsLoading(false);
    }
  };

  // Login + Checkout flow for existing users
  const handleLoginAndCheckout = async (e) => {
    e.preventDefault();
    
    if (!loginForm.email || !loginForm.password) {
      toast.error("Please fill in all fields");
      return;
    }
    
    setIsLoading(true);
    try {
      // First login
      await axios.post(`${API}/api/auth/login`, {
        email: loginForm.email,
        password: loginForm.password
      }, { withCredentials: true });
      
      // Then create checkout
      const originUrl = window.location.origin;
      const response = await axios.post(`${API}/api/stripe/checkout`, {
        plan_id: "monthly",
        origin_url: originUrl
      }, { withCredentials: true });

      // Redirect to Stripe Checkout
      window.location.href = response.data.checkout_url;
    } catch (error) {
      console.error("Login checkout error:", error);
      if (error.response?.status === 401) {
        toast.error("Invalid email or password");
      } else if (error.response?.data?.detail) {
        toast.error(error.response.data.detail);
      } else {
        toast.error("Failed to start checkout. Please try again.");
      }
      setIsLoading(false);
    }
  };

  // Existing user checkout (already logged in)
  const handleExistingUserCheckout = async () => {
    setIsLoading(true);
    try {
      const originUrl = window.location.origin;
      const response = await axios.post(`${API}/api/stripe/checkout`, {
        plan_id: "monthly",
        origin_url: originUrl
      }, { withCredentials: true });

      window.location.href = response.data.checkout_url;
    } catch (error) {
      console.error("Checkout error:", error);
      if (error.response?.data?.detail) {
        toast.error(error.response.data.detail);
      } else {
        toast.error("Failed to start checkout. Please try again.");
      }
      setIsLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!window.confirm("Are you sure you want to cancel your subscription?")) {
      return;
    }

    try {
      await axios.post(`${API}/api/stripe/cancel`, {}, {
        withCredentials: true
      });
      toast.success("Subscription canceled. You'll have access until your current period ends.");
      fetchSubscriptionStatus();
    } catch (error) {
      toast.error("Failed to cancel subscription");
    }
  };

  const features = plan?.features || [
    "Unlimited leads",
    "AI follow-up suggestions",
    "Daily email summaries",
    "Phone scripts",
    "Momentum Mode",
    "FIS Score tracking"
  ];

  // Loading state while checking payment
  if (checkingStatus) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md"
        >
          <Loader2 className="w-12 h-12 text-[#0F4C3A] animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-[#1C1917] mb-2">
            Processing your payment...
          </h2>
          <p className="text-[#57534E]">
            Please wait while we confirm your subscription.
          </p>
        </motion.div>
      </div>
    );
  }

  // Active subscription view
  if (subscriptionStatus?.is_active) {
    const trialEnds = subscriptionStatus.trial_ends_at
      ? new Date(subscriptionStatus.trial_ends_at)
      : null;
    const daysLeft = trialEnds
      ? Math.max(0, Math.ceil((trialEnds - new Date()) / (1000 * 60 * 60 * 24)))
      : 0;

    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 py-12 px-4">
        <div className="max-w-lg mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b52] p-6 text-white">
              <div className="flex items-center gap-3 mb-2">
                <Crown className="w-8 h-8" />
                <h1 className="text-2xl font-bold">NudgeLead Pro</h1>
              </div>
              <p className="text-white/80">You're on the Pro plan</p>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-sm text-[#57534E]">Status</p>
                  <Badge className={
                    subscriptionStatus.status === "trialing"
                      ? "bg-amber-100 text-amber-700 mt-1"
                      : subscriptionStatus.status === "active"
                      ? "bg-green-100 text-green-700 mt-1"
                      : "bg-red-100 text-red-700 mt-1"
                  }>
                    {subscriptionStatus.status === "trialing" ? "Trial" : 
                     subscriptionStatus.status === "active" ? "Active" :
                     subscriptionStatus.status === "canceled" ? "Canceled" : "Expired"}
                  </Badge>
                </div>
                {subscriptionStatus.status === "trialing" && trialEnds && (
                  <div className="text-right">
                    <p className="text-sm text-[#57534E]">Trial ends in</p>
                    <p className="text-2xl font-bold text-[#0F4C3A]">{daysLeft} days</p>
                  </div>
                )}
              </div>

              <div className="space-y-3 mb-6">
                {features.map((feature, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Check className="w-5 h-5 text-[#0F4C3A]" />
                    <span className="text-[#1C1917]">{feature}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-3">
                <Button
                  onClick={() => navigate("/app/dashboard")}
                  className="w-full bg-[#0F4C3A] hover:bg-[#0a3328]"
                  data-testid="go-to-dashboard-btn"
                >
                  Go to Dashboard
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                
                {subscriptionStatus.status !== "canceled" && (
                  <Button
                    variant="ghost"
                    onClick={handleCancelSubscription}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    data-testid="cancel-subscription-btn"
                  >
                    Cancel Subscription
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  // Pricing page for non-subscribers
  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <Badge className="bg-[#0F4C3A]/10 text-[#0F4C3A] mb-4">
            <Sparkles className="w-3 h-3 mr-1" />
            14-Day Free Trial
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold text-[#1C1917] mb-4">
            Never Lose a Lead Again
          </h1>
          <p className="text-xl text-[#57534E] max-w-2xl mx-auto">
            Turn forgotten contacts into closed deals with AI-powered follow-ups that feel genuinely personal.
          </p>
        </motion.div>

        {/* Main Content */}
        <div className="grid lg:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* Pricing Card */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden border-2 border-[#0F4C3A] h-full">
              <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b52] p-6 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">NudgeLead Pro</h2>
                    <p className="text-white/80">Everything you need to close more deals</p>
                  </div>
                  <Badge className="bg-white/20 text-white border-white/30">
                    Most Popular
                  </Badge>
                </div>
              </div>

              <div className="p-6 bg-stone-50 border-b border-stone-200">
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-bold text-[#1C1917]">$29</span>
                  <span className="text-[#57534E]">/month</span>
                </div>
                <p className="text-sm text-[#57534E] mt-2">
                  Start with a 14-day free trial. Cancel anytime.
                </p>
              </div>

              <div className="p-6 space-y-4">
                {features.map((feature, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + idx * 0.05 }}
                    className="flex items-center gap-3"
                  >
                    <div className="w-5 h-5 rounded-full bg-[#0F4C3A]/10 flex items-center justify-center">
                      <Check className="w-3 h-3 text-[#0F4C3A]" />
                    </div>
                    <span className="text-[#1C1917]">{feature}</span>
                  </motion.div>
                ))}
              </div>

              {/* Trust Signals */}
              <div className="p-6 bg-stone-50 border-t border-stone-200">
                <div className="flex flex-wrap justify-center gap-6">
                  <div className="flex items-center gap-2 text-[#57534E]">
                    <Shield className="w-4 h-4 text-[#0F4C3A]" />
                    <span className="text-xs">Secure Payment</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#57534E]">
                    <Clock className="w-4 h-4 text-[#0F4C3A]" />
                    <span className="text-xs">14-Day Trial</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#57534E]">
                    <Zap className="w-4 h-4 text-[#0F4C3A]" />
                    <span className="text-xs">Cancel Anytime</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Auth Form */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="bg-white rounded-2xl shadow-xl p-6 h-full">
              {isLoggedIn ? (
                // Logged in user - just show checkout button
                <div className="h-full flex flex-col justify-center">
                  <div className="text-center mb-6">
                    <Crown className="w-12 h-12 text-[#0F4C3A] mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-[#1C1917] mb-2">
                      Ready to Upgrade?
                    </h3>
                    <p className="text-[#57534E]">
                      You're logged in. Click below to start your free trial.
                    </p>
                  </div>
                  <Button
                    onClick={handleExistingUserCheckout}
                    disabled={isLoading}
                    className="w-full h-12 bg-[#0F4C3A] hover:bg-[#0a3328] text-lg font-semibold"
                    data-testid="start-trial-btn"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Starting...
                      </>
                    ) : (
                      <>
                        Start Free Trial
                        <ArrowRight className="w-5 h-5 ml-2" />
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                // Not logged in - show signup/login tabs
                <>
                  <h3 className="text-xl font-bold text-[#1C1917] mb-6 text-center">
                    Get Started
                  </h3>
                  
                  <Tabs value={authTab} onValueChange={setAuthTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 mb-6">
                      <TabsTrigger value="signup" data-testid="signup-tab">New User</TabsTrigger>
                      <TabsTrigger value="login" data-testid="login-tab">Existing User</TabsTrigger>
                    </TabsList>

                    <TabsContent value="signup">
                      <form onSubmit={handleSignupAndCheckout} className="space-y-4">
                        <div>
                          <Label htmlFor="signup-name" className="text-sm font-medium text-[#1C1917]">
                            Full Name
                          </Label>
                          <div className="relative mt-1">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#57534E]" />
                            <Input
                              id="signup-name"
                              type="text"
                              placeholder="John Smith"
                              value={signupForm.name}
                              onChange={(e) => setSignupForm({ ...signupForm, name: e.target.value })}
                              className="pl-10"
                              data-testid="signup-name-input"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <Label htmlFor="signup-email" className="text-sm font-medium text-[#1C1917]">
                            Email
                          </Label>
                          <div className="relative mt-1">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#57534E]" />
                            <Input
                              id="signup-email"
                              type="email"
                              placeholder="you@example.com"
                              value={signupForm.email}
                              onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                              className="pl-10"
                              data-testid="signup-email-input"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <Label htmlFor="signup-password" className="text-sm font-medium text-[#1C1917]">
                            Password
                          </Label>
                          <div className="relative mt-1">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#57534E]" />
                            <Input
                              id="signup-password"
                              type="password"
                              placeholder="Min 6 characters"
                              value={signupForm.password}
                              onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                              className="pl-10"
                              data-testid="signup-password-input"
                            />
                          </div>
                        </div>

                        <Button
                          type="submit"
                          disabled={isLoading}
                          className="w-full h-12 bg-[#0F4C3A] hover:bg-[#0a3328] text-lg font-semibold"
                          data-testid="signup-submit-btn"
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                              Processing...
                            </>
                          ) : (
                            <>
                              Start Free Trial
                              <ArrowRight className="w-5 h-5 ml-2" />
                            </>
                          )}
                        </Button>
                        
                        <p className="text-xs text-center text-[#57534E]">
                          By signing up, you agree to our Terms of Service
                        </p>
                      </form>
                    </TabsContent>

                    <TabsContent value="login">
                      <form onSubmit={handleLoginAndCheckout} className="space-y-4">
                        <div>
                          <Label htmlFor="login-email" className="text-sm font-medium text-[#1C1917]">
                            Email
                          </Label>
                          <div className="relative mt-1">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#57534E]" />
                            <Input
                              id="login-email"
                              type="email"
                              placeholder="you@example.com"
                              value={loginForm.email}
                              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                              className="pl-10"
                              data-testid="login-email-input"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <Label htmlFor="login-password" className="text-sm font-medium text-[#1C1917]">
                            Password
                          </Label>
                          <div className="relative mt-1">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#57534E]" />
                            <Input
                              id="login-password"
                              type="password"
                              placeholder="Your password"
                              value={loginForm.password}
                              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                              className="pl-10"
                              data-testid="login-password-input"
                            />
                          </div>
                        </div>

                        <Button
                          type="submit"
                          disabled={isLoading}
                          className="w-full h-12 bg-[#0F4C3A] hover:bg-[#0a3328] text-lg font-semibold"
                          data-testid="login-submit-btn"
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                              Processing...
                            </>
                          ) : (
                            <>
                              Sign In & Subscribe
                              <ArrowRight className="w-5 h-5 ml-2" />
                            </>
                          )}
                        </Button>
                      </form>
                    </TabsContent>
                  </Tabs>
                </>
              )}
            </div>
          </motion.div>
        </div>

        {/* Back to Home */}
        <div className="text-center mt-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
            className="text-[#57534E]"
          >
            <X className="w-4 h-4 mr-2" />
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PricingPage;
