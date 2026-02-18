import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useInView } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { 
  Clock, 
  Brain, 
  MessageSquare, 
  CheckCircle2, 
  ArrowRight, 
  Mail, 
  Lock, 
  User,
  Zap,
  Calendar,
  Users,
  AlertCircle,
  X,
  Check,
  Timer,
  Inbox,
  Send,
  ChevronDown
} from "lucide-react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Animation variants
const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6 } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 }
  }
};

// Reusable animated section wrapper
const AnimatedSection = ({ children, className = "" }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  
  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={isInView ? "visible" : "hidden"}
      variants={staggerContainer}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const Landing = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  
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
    const clientId = "582478940311-sv9n00ndrvplr8o916qog81o7tp4nk1n.apps.googleusercontent.com";
    // Use current origin for redirect to support both preview and production URLs
    const currentOrigin = window.location.origin;
    const redirectUri = `${currentOrigin}/api/auth/google/callback`;
    const scope = "openid email profile";
    
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: scope,
      access_type: "offline",
      prompt: "consent"
    });
    
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      // Detect browser timezone
      const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      
      const response = await axios.post(`${API}/auth/login`, {
        email: loginEmail,
        password: loginPassword,
        timezone: browserTimezone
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
      // Detect browser timezone
      const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      
      const response = await axios.post(`${API}/auth/register`, {
        email: registerEmail,
        password: registerPassword,
        name: registerName,
        timezone: browserTimezone
      }, { withCredentials: true });
      
      toast.success("Account created! Welcome to NudgeLead");
      navigate("/dashboard", { state: { user: response.data } });
    } catch (error) {
      toast.error(error.response?.data?.detail || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#FAFAF9]/90 backdrop-blur-md border-b border-stone-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <img 
                src="https://customer-assets.emergentagent.com/job_realestate-ai-153/artifacts/s72b3dht_Photoroom_20260203_172516.png" 
                alt="NudgeLead" 
                className="h-10 w-auto object-contain"
              />
            </div>
            <div className="hidden md:flex items-center gap-8">
              <button onClick={() => scrollToSection('how-it-works')} className="text-sm text-[#57534E] hover:text-[#1C1917] transition-colors">
                How It Works
              </button>
              <button onClick={() => scrollToSection('features')} className="text-sm text-[#57534E] hover:text-[#1C1917] transition-colors">
                Features
              </button>
              <button onClick={() => scrollToSection('pricing')} className="text-sm text-[#57534E] hover:text-[#1C1917] transition-colors">
                Pricing
              </button>
            </div>
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                className="text-sm text-[#57534E] hover:text-[#1C1917]"
                onClick={() => setShowAuthModal(true)}
              >
                Sign In
              </Button>
              <Button 
                className="bg-[#0F4C3A] hover:bg-[#0d3f30] text-white text-sm px-4 h-9 rounded-lg"
                onClick={() => setShowAuthModal(true)}
                data-testid="nav-cta-btn"
              >
                Start Free Trial
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section - Optimized for mobile scroll discovery */}
      <section className="pt-20 pb-8 md:pt-36 md:pb-24 px-4 sm:px-6 min-h-[auto] md:min-h-[85vh] flex flex-col justify-center">
        <div className="max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-4 md:space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 bg-[#E8F3F1] rounded-full text-[#0F4C3A] text-xs md:text-sm font-medium">
              <Clock className="w-3 h-3 md:w-4 md:h-4" />
              14-Day Free Trial • Then $29/month
            </div>
            
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#1C1917] leading-tight" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Follow up with every lead.{" "}
              <span className="text-[#0F4C3A]">Close more deals.</span>
            </h1>
            
            <p className="text-base sm:text-xl text-[#57534E] max-w-2xl mx-auto leading-relaxed">
              NudgeLead tells you who to contact today and writes the message for you. Try it free.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 md:pt-4">
              <Button 
                size="lg"
                className="w-full sm:w-auto bg-[#0F4C3A] hover:bg-[#0d3f30] text-white text-base px-8 h-12 md:h-14 rounded-xl font-semibold shadow-lg shadow-[#0F4C3A]/20"
                onClick={() => setShowAuthModal(true)}
                data-testid="hero-cta-btn"
              >
                Start Free Trial
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </div>
            
            <p className="text-xs md:text-sm text-[#57534E]">
              No charge for 14 days. Cancel anytime.
            </p>
          </motion.div>
        </div>
        
        {/* Scroll Down Indicator - Mobile Only */}
        <motion.div 
          className="flex md:hidden flex-col items-center mt-6 pt-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 0.5 }}
        >
          <button 
            onClick={() => scrollToSection('problem-section')}
            className="flex flex-col items-center gap-1 text-[#57534E] hover:text-[#0F4C3A] transition-colors"
          >
            <span className="text-xs font-medium">See how it works</span>
            <motion.div
              animate={{ y: [0, 6, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            >
              <ChevronDown className="w-5 h-5" />
            </motion.div>
          </button>
        </motion.div>
      </section>

      {/* Problem Section - Higher contrast background for mobile scroll visibility */}
      <section id="problem-section" className="py-12 md:py-24 px-4 sm:px-6 bg-[#F0EBE3]">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-8 md:space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-3 md:space-y-4">
              <h2 className="text-2xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Following up shouldn't feel like a second job
              </h2>
              <p className="text-base md:text-lg text-[#57534E] max-w-2xl mx-auto">
                You're already busy. But leads slip through the cracks, and that costs you money.
              </p>
            </motion.div>
            
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  icon: Brain,
                  title: "Mental overload",
                  description: "Trying to remember who needs a follow-up and when is exhausting."
                },
                {
                  icon: MessageSquare,
                  title: "Repetitive writing",
                  description: "Typing the same \"just checking in\" emails over and over wastes time."
                },
                {
                  icon: AlertCircle,
                  title: "CRMs are bloated",
                  description: "Traditional CRMs have too many features you don't need and don't use."
                }
              ].map((item, index) => (
                <motion.div
                  key={index}
                  variants={fadeInUp}
                  className="p-6 rounded-2xl bg-stone-50 border border-stone-100"
                >
                  <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center mb-4">
                    <item.icon className="w-6 h-6 text-red-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#1C1917] mb-2">{item.title}</h3>
                  <p className="text-[#57534E]">{item.description}</p>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* Solution Section */}
      <section className="py-16 md:py-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#E8F3F1] rounded-full text-[#0F4C3A] text-sm font-medium">
                The Solution
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                One simple place for what matters today
              </h2>
              <p className="text-lg text-[#57534E] max-w-2xl mx-auto">
                NudgeLead replaces mental reminders and manual follow-up with a calm, focused dashboard that tells you exactly what to do.
              </p>
            </motion.div>

            <motion.div variants={fadeInUp} className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-6">
                {[
                  {
                    icon: Inbox,
                    title: "See who needs attention",
                    description: "Your daily dashboard shows overdue leads, today's follow-ups, and upcoming tasks at a glance."
                  },
                  {
                    icon: Send,
                    title: "Ready-made message suggestions",
                    description: "Get contextual follow-up messages you can copy, edit, or send — no more blank page anxiety."
                  },
                  {
                    icon: Timer,
                    title: "Finish in minutes, not hours",
                    description: "Complete your daily follow-ups in 5-10 minutes instead of scattered throughout the day."
                  }
                ].map((item, index) => (
                  <div key={index} className="flex gap-4">
                    <div className="w-10 h-10 rounded-lg bg-[#E8F3F1] flex items-center justify-center flex-shrink-0">
                      <item.icon className="w-5 h-5 text-[#0F4C3A]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#1C1917] mb-1">{item.title}</h3>
                      <p className="text-sm text-[#57534E]">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Mock Dashboard Preview */}
              <div className="bg-white rounded-2xl border border-stone-200 shadow-xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm text-[#57534E]">
                  <span className="font-medium text-[#1C1917]">Today's Dashboard</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-stone-50 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-[#1C1917]">24</div>
                    <div className="text-xs text-[#57534E]">Total Leads</div>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-amber-600">5</div>
                    <div className="text-xs text-[#57534E]">Due Today</div>
                  </div>
                  <div className="bg-red-50 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-red-500">2</div>
                    <div className="text-xs text-[#57534E]">Overdue</div>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-medium text-[#57534E] uppercase tracking-wide">Follow up today</div>
                  {["Sarah M. — Actively looking", "Mike R. — Looking soon", "Jennifer L. — Referral"].map((name, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg">
                      <span className="text-sm text-[#1C1917]">{name}</span>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-[#0F4C3A]">
                        Nudge
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* AI Message Preview Section */}
      <section className="py-16 md:py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#E8F3F1] rounded-full text-[#0F4C3A] text-sm font-medium">
                <Zap className="w-4 h-4" />
                AI-Powered Messages
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Stop typing the same emails over and over
              </h2>
              <p className="text-lg text-[#57534E] max-w-2xl mx-auto">
                Add a quick note about your lead, and NudgeLead writes personalized follow-up messages for you. Just copy, edit if needed, and send.
              </p>
            </motion.div>

            <motion.div variants={fadeInUp} className="grid md:grid-cols-2 gap-8 items-start">
              {/* Lead Note Input */}
              <div className="space-y-4">
                <div className="bg-stone-50 rounded-2xl border border-stone-200 p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#0F4C3A] flex items-center justify-center text-white font-semibold text-sm">
                      MR
                    </div>
                    <div>
                      <div className="font-semibold text-[#1C1917]">Marcus Rodriguez</div>
                      <div className="text-sm text-[#57534E]">marcus.r@email.com</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#57534E] uppercase tracking-wide">Your Note</div>
                    <div className="bg-white rounded-xl p-4 border border-stone-200 text-[#1C1917]">
                      "Interested in buying a home in a few months. Looking at 3-4 bedroom houses in the Westside area. Budget around $650k. First-time buyer."
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-[#57534E]">
                    <Calendar className="w-4 h-4" />
                    <span>Last contacted: 5 days ago</span>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-2 text-[#0F4C3A] font-medium">
                  <ArrowRight className="w-5 h-5" />
                  <span>AI generates your message</span>
                </div>
              </div>

              {/* AI Generated Message Preview */}
              <div className="bg-white rounded-2xl border border-stone-200 shadow-xl overflow-hidden">
                <div className="bg-gradient-to-r from-[#0F4C3A] to-[#1a6b52] p-4">
                  <div className="flex items-center gap-2 text-white">
                    <Zap className="w-5 h-5" />
                    <span className="font-semibold">AI-Generated Follow-Up</span>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#A8A29E] uppercase tracking-wide">To</div>
                    <div className="text-[#1C1917] font-medium">Marcus Rodriguez</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#A8A29E] uppercase tracking-wide">Subject</div>
                    <div className="text-[#1C1917] font-medium">Quick update on Westside homes in your price range</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#A8A29E] uppercase tracking-wide">Message</div>
                    <div className="bg-stone-50 rounded-xl p-4 text-[#57534E] text-sm leading-relaxed space-y-3">
                      <p>Hi Marcus,</p>
                      <p>Hope you're doing well! I wanted to check in since we last spoke about your home search. I know you mentioned looking for a 3-4 bedroom in the Westside area around $650k — great news, a few new listings just hit the market that could be a perfect fit.</p>
                      <p>Since you're planning to buy in the next few months, now's actually a great time to get pre-approved if you haven't already. It'll put you in a stronger position when you find the right place.</p>
                      <p>Would you have 15 minutes this week to catch up? I'd love to share what's available and answer any questions.</p>
                      <p>Best,<br />Amanda Chen</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <Button size="sm" className="bg-[#0F4C3A] hover:bg-[#0d3f30] text-white rounded-lg">
                      <Send className="w-4 h-4 mr-2" />
                      Copy Message
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-lg border-stone-200">
                      Regenerate
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div variants={fadeInUp} className="text-center">
              <Button 
                size="lg"
                className="bg-[#0F4C3A] hover:bg-[#0d3f30] text-white text-base px-8 h-14 rounded-xl font-semibold shadow-lg shadow-[#0F4C3A]/20"
                onClick={() => setShowAuthModal(true)}
              >
                Try AI Messages Free for 14 Days
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 md:py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                How it works
              </h2>
              <p className="text-lg text-[#57534E]">
                Three simple steps to start converting more leads
              </p>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  step: "1",
                  title: "Sign Up in Seconds",
                  description: "Enter your info + card to start your free trial. No charge for 14 days.",
                  icon: User
                },
                {
                  step: "2",
                  title: "Automate Your Follow-Ups",
                  description: "NudgeLead reminds you who to contact and when. Never forget a lead again.",
                  icon: Calendar
                },
                {
                  step: "3",
                  title: "Convert More Leads",
                  description: "See results immediately. Continue for just $29/month after your trial.",
                  icon: Send
                }
              ].map((item, index) => (
                <motion.div
                  key={index}
                  variants={fadeInUp}
                  className="relative"
                >
                  <div className="text-center space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E8F3F1] flex items-center justify-center">
                      <item.icon className="w-7 h-7 text-[#0F4C3A]" />
                    </div>
                    <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#0F4C3A] text-white text-sm font-bold">
                      {item.step}
                    </div>
                    <h3 className="text-xl font-semibold text-[#1C1917]">{item.title}</h3>
                    <p className="text-[#57534E]">{item.description}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* Dashboard Positioning */}
      <section className="py-16 md:py-24 px-4 sm:px-6 bg-[#0F4C3A]">
        <div className="max-w-4xl mx-auto text-center">
          <AnimatedSection className="space-y-6">
            <motion.h2 variants={fadeInUp} className="text-3xl sm:text-4xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
              An at-a-glance snapshot — not another analytics tool
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-lg text-[#A7C4BC] max-w-2xl mx-auto">
              No charts. No pipelines. No reports. Just instant clarity on what matters today so you can take action, not analyze data.
            </motion.p>
            <motion.div variants={fadeInUp} className="flex flex-wrap justify-center gap-4 pt-4">
              {["No analytics dashboards", "No sales pipelines", "No complex reports"].map((item, i) => (
                <div key={i} className="flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full text-white text-sm">
                  <X className="w-4 h-4 text-red-400" />
                  {item}
                </div>
              ))}
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 md:py-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Features that save you time
              </h2>
              <p className="text-lg text-[#57534E]">
                Every feature is designed for one purpose: get you back to what you do best
              </p>
            </motion.div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: Zap,
                  title: "At-a-glance dashboard",
                  description: "See everything important in seconds — overdue, today, upcoming."
                },
                {
                  icon: Calendar,
                  title: "Daily follow-up reminders",
                  description: "Know exactly who needs attention today without thinking about it."
                },
                {
                  icon: MessageSquare,
                  title: "Message suggestions",
                  description: "AI-powered message ideas so you don't have to start from scratch."
                },
                {
                  icon: Users,
                  title: "Simple categorization",
                  description: "Tag leads by situation — actively looking, browsing, referral, etc."
                },
                {
                  icon: CheckCircle2,
                  title: "Works with your tools",
                  description: "Copy messages to any email client, CRM, or messaging app."
                },
                {
                  icon: Clock,
                  title: "5-minute daily routine",
                  description: "Complete all your follow-ups in a single focused session."
                }
              ].map((feature, index) => (
                <motion.div
                  key={index}
                  variants={fadeInUp}
                  className="p-6 rounded-2xl bg-white border border-stone-100 hover:border-[#0F4C3A]/20 hover:shadow-lg transition-all duration-300"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#E8F3F1] flex items-center justify-center mb-4">
                    <feature.icon className="w-6 h-6 text-[#0F4C3A]" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#1C1917] mb-2">{feature.title}</h3>
                  <p className="text-[#57534E] text-sm">{feature.description}</p>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* Who It's For */}
      <section className="py-16 md:py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Is NudgeLead for you?
              </h2>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-8">
              <motion.div variants={fadeInUp} className="p-8 rounded-2xl bg-[#E8F3F1] border border-[#0F4C3A]/10">
                <div className="flex items-center gap-2 mb-6">
                  <Check className="w-6 h-6 text-[#0F4C3A]" />
                  <h3 className="text-xl font-semibold text-[#0F4C3A]">Perfect for</h3>
                </div>
                <ul className="space-y-4">
                  {[
                    "Real estate agents managing multiple leads",
                    "Contractors juggling project inquiries",
                    "Consultants with ongoing client touchpoints",
                    "Small business owners handling inbound leads",
                    "Solo professionals who hate traditional CRMs"
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[#0F4C3A] flex-shrink-0 mt-0.5" />
                      <span className="text-[#1C1917]">{item}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>

              <motion.div variants={fadeInUp} className="p-8 rounded-2xl bg-stone-50 border border-stone-200">
                <div className="flex items-center gap-2 mb-6">
                  <X className="w-6 h-6 text-[#57534E]" />
                  <h3 className="text-xl font-semibold text-[#57534E]">Not designed for</h3>
                </div>
                <ul className="space-y-4">
                  {[
                    "Large enterprise sales teams",
                    "Complex multi-stage sales pipelines",
                    "Teams needing detailed analytics & reporting",
                    "Organizations requiring team permissions"
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <X className="w-5 h-5 text-[#A8A29E] flex-shrink-0 mt-0.5" />
                      <span className="text-[#57534E]">{item}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-16 md:py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <AnimatedSection className="space-y-8">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Simple, Transparent Pricing
              </h2>
              <p className="text-lg text-[#57534E] max-w-xl mx-auto">
                Start your 14-day free trial and see how much easier lead follow-up can be. After the trial, your subscription automatically continues at $29/month. Cancel anytime — no surprises.
              </p>
            </motion.div>

            <motion.div variants={fadeInUp} className="bg-white rounded-3xl border border-stone-200 shadow-xl overflow-hidden">
              <div className="p-8 text-center border-b border-stone-100">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#E8F3F1] rounded-full text-[#0F4C3A] text-sm font-medium mb-4">
                  14-Day Free Trial
                </div>
                <div className="flex items-baseline justify-center gap-1 mb-2">
                  <span className="text-5xl font-bold text-[#1C1917]">$29</span>
                  <span className="text-xl text-[#57534E]">/month</span>
                </div>
                <p className="text-[#57534E]">after your free trial ends</p>
              </div>
              <div className="p-8 space-y-4">
                {[
                  { text: "Save Time", desc: "Automatic follow-up reminders keep you on track" },
                  { text: "Never Lose a Lead", desc: "Keep your contacts organized and prioritized" },
                  { text: "Boost Conversions", desc: "Know exactly who to follow up with and when" },
                  { text: "AI Message Suggestions", desc: "Get personalized messages in seconds" },
                  { text: "Unlimited Leads", desc: "No caps on your growth" }
                ].map((feature, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#0F4C3A] flex-shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[#1C1917] font-medium">{feature.text}</span>
                      <span className="text-[#57534E]"> — {feature.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-8 bg-stone-50">
                <Button 
                  size="lg"
                  className="w-full bg-[#0F4C3A] hover:bg-[#0d3f30] text-white h-14 rounded-xl font-semibold text-base"
                  onClick={() => setShowAuthModal(true)}
                  data-testid="pricing-cta-btn"
                >
                  Start Free Trial
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
                <p className="text-center text-sm text-[#57534E] mt-4">
                  Enter your card now. No charge until your trial ends.
                </p>
              </div>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 md:py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-3xl mx-auto">
          <AnimatedSection className="space-y-8">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Frequently Asked Questions
              </h2>
            </motion.div>

            <div className="space-y-4">
              {[
                {
                  question: "Do I need a credit card to start?",
                  answer: "Yes, we ask for your card upfront to ensure a seamless experience. Your card won't be charged until the 14-day trial ends."
                },
                {
                  question: "What happens after the trial ends?",
                  answer: "Your subscription automatically continues at $29/month unless canceled. You'll get full access to all features with no interruption."
                },
                {
                  question: "Can I cancel anytime?",
                  answer: "Absolutely. Cancel anytime during your trial or subscription — no long-term commitment, no questions asked."
                },
                {
                  question: "Is my data secure?",
                  answer: "Yes. We use industry-standard security practices, including encrypted connections, to protect your data. We do not sell or share your lead data for marketing purposes. Your leads remain yours — always."
                }
              ].map((faq, i) => (
                <motion.div
                  key={i}
                  variants={fadeInUp}
                  className="p-6 rounded-2xl bg-stone-50 border border-stone-100"
                >
                  <h3 className="text-lg font-semibold text-[#1C1917] mb-2">{faq.question}</h3>
                  <p className="text-[#57534E]">{faq.answer}</p>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 md:py-24 px-4 sm:px-6 bg-[#0F4C3A]">
        <div className="max-w-3xl mx-auto text-center">
          <AnimatedSection className="space-y-8">
            <motion.div variants={fadeInUp} className="space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Ready to convert more leads?
              </h2>
              <p className="text-lg text-[#A7C4BC] max-w-xl mx-auto">
                Start your 14-day free trial today. No charge until your trial ends. Cancel anytime.
              </p>
            </motion.div>
            
            <motion.div variants={fadeInUp} className="space-y-3">
              <Button 
                size="lg"
                className="bg-white text-[#0F4C3A] hover:bg-stone-100 text-base px-8 h-14 rounded-xl font-semibold shadow-lg"
                onClick={() => setShowAuthModal(true)}
                data-testid="final-cta-btn"
              >
                Start Free Trial – Cancel Anytime
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
              <p className="text-sm text-[#A7C4BC]">
                Enter your card now. No charge until your trial ends.
              </p>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 border-t border-stone-100">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <img 
                src="https://customer-assets.emergentagent.com/job_realestate-ai-153/artifacts/s72b3dht_Photoroom_20260203_172516.png" 
                alt="NudgeLead" 
                className="h-8 w-auto object-contain"
              />
            </div>
            <div className="flex items-center gap-6">
              <a href="/privacy" className="text-sm text-[#57534E] hover:text-[#1C1917] transition-colors">Privacy Policy</a>
              <a href="/terms" className="text-sm text-[#57534E] hover:text-[#1C1917] transition-colors">Terms of Service</a>
            </div>
            <p className="text-sm text-[#A8A29E]">
              © 2026 NudgeLead. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowAuthModal(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative w-full max-w-md"
          >
            <Card className="bg-white rounded-2xl shadow-2xl border-0" data-testid="auth-card">
              <button 
                onClick={() => setShowAuthModal(false)}
                className="absolute top-4 right-4 p-2 rounded-full hover:bg-stone-100 transition-colors"
              >
                <X className="w-5 h-5 text-[#57534E]" />
              </button>
              <CardHeader className="space-y-2 pb-4 pt-8">
                <CardTitle className="text-2xl font-bold text-center" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Start Your Free Trial
                </CardTitle>
                <CardDescription className="text-center text-[#57534E]">
                  14 days free • Then $29/month • Cancel anytime
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 pb-8">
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

                <Tabs defaultValue="register" className="w-full">
                  <TabsList className="grid w-full grid-cols-2 mb-4 bg-stone-100 rounded-xl p-1">
                    <TabsTrigger 
                      value="register" 
                      className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm"
                      data-testid="register-tab"
                    >
                      Sign Up
                    </TabsTrigger>
                    <TabsTrigger 
                      value="login" 
                      className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm"
                      data-testid="login-tab"
                    >
                      Sign In
                    </TabsTrigger>
                  </TabsList>
                  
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
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200"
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
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200"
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
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200"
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
                        className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
                        disabled={isLoading}
                        data-testid="register-submit-btn"
                      >
                        {isLoading ? "Creating account..." : "Start Free Trial"}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </form>
                  </TabsContent>
                  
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
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200"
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
                            className="pl-10 h-12 rounded-xl bg-stone-50 border-stone-200"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            required
                            data-testid="login-password-input"
                          />
                        </div>
                      </div>
                      <Button 
                        type="submit" 
                        className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
                        disabled={isLoading}
                        data-testid="login-submit-btn"
                      >
                        {isLoading ? "Signing in..." : "Sign In"}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>

                <p className="text-xs text-center text-[#57534E]">
                  Your card won't be charged until your 14-day trial ends.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Landing;
