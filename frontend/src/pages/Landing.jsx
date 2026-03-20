import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useInView } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { trackSignup, trackStartTrial, trackButtonClick } from "@/lib/analytics";
import { 
  ArrowRight, 
  Mail, 
  Lock, 
  User,
  X,
  Check,
  CheckCircle2,
  TrendingUp,
  Phone,
  MessageSquare,
  Zap,
  Target,
  Clock,
  BarChart3,
  ChevronDown,
  Play,
  Edit3,
  RefreshCw,
  Send,
  AlertTriangle,
  Minus,
  Plus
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

// FAQ Accordion Component
const FAQItem = ({ question, answer, isOpen, onClick }) => (
  <motion.div 
    variants={fadeInUp}
    className="border-b border-stone-200 last:border-0"
  >
    <button
      onClick={onClick}
      className="w-full py-6 flex items-center justify-between text-left"
    >
      <span className="text-lg font-semibold text-[#1C1917] pr-4">{question}</span>
      <div className={`w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}>
        <ChevronDown className="w-5 h-5 text-[#57534E]" />
      </div>
    </button>
    <motion.div
      initial={false}
      animate={{ height: isOpen ? 'auto' : 0, opacity: isOpen ? 1 : 0 }}
      transition={{ duration: 0.3 }}
      className="overflow-hidden"
    >
      <p className="pb-6 text-[#57534E] leading-relaxed">{answer}</p>
    </motion.div>
  </motion.div>
);

export const Landing = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [openFAQ, setOpenFAQ] = useState(0);
  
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
          navigate("/app/dashboard", { replace: true });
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
      const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      
      const response = await axios.post(`${API}/auth/login`, {
        email: loginEmail,
        password: loginPassword,
        timezone: browserTimezone
      }, { withCredentials: true });
      
      toast.success("Welcome back!");
      navigate("/app/dashboard", { state: { user: response.data } });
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
      const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      
      const response = await axios.post(`${API}/auth/register`, {
        email: registerEmail,
        password: registerPassword,
        name: registerName,
        timezone: browserTimezone
      }, { withCredentials: true });
      
      toast.success("Account created! Welcome to NudgeLead");
      trackSignup();
      navigate("/app/dashboard", { state: { user: response.data } });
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

  const faqs = [
    {
      question: "Is this just a reminder app?",
      answer: "No. Reminder tools tell you something is due. NudgeLead tells you what to say, when to say it, and tracks how well you execute. It's a complete follow-up execution system."
    },
    {
      question: "Does it send messages automatically?",
      answer: "No. You stay in control. When you're ready, click Send and it opens directly in your email or text app. You decide what goes out and when."
    },
    {
      question: "Do I need to replace my CRM?",
      answer: "No. NudgeLead works alongside your CRM. It handles daily execution — the actual follow-up actions — while your CRM continues to store and organize your data."
    },
    {
      question: "What if I prefer to call my leads?",
      answer: "NudgeLead generates phone follow-up scripts and suggested call timing as well. You'll receive personalized call talking points and structured guidance so your conversations are confident and consistent."
    },
    {
      question: "Why require a credit card?",
      answer: "Because this is a serious execution system. If it doesn't improve your follow-up discipline within 14 days, cancel anytime. The card requirement ensures you're committed to actually using the tool."
    }
  ];

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#FAFAF9]/95 backdrop-blur-md border-b border-stone-100">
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
              <button onClick={() => navigate('/pricing')} className="text-sm text-[#57534E] hover:text-[#1C1917] transition-colors">
                Pricing
              </button>
              <button onClick={() => scrollToSection('faq')} className="text-sm text-[#57534E] hover:text-[#1C1917] transition-colors">
                FAQ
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
                onClick={() => navigate('/pricing')}
                data-testid="nav-cta-btn"
              >
                Start 14-Day Trial
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* ===== HERO SECTION ===== */}
      <section className="pt-24 md:pt-32 pb-16 md:pb-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center space-y-6"
          >
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#1C1917] leading-[1.1]" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Your competition is following up.
              <br />
              <span className="text-[#0F4C3A]">Are you?</span>
            </h1>
            
            <p className="text-lg sm:text-xl text-[#57534E] max-w-3xl mx-auto leading-relaxed">
              Most deals aren't lost because of price. They're lost because someone stopped following up. 
              NudgeLead is an AI-powered follow-up system that tells you who to contact, what to say, 
              and when to reach out — so you close more deals and stop leaking income.
            </p>
            
            <div className="flex flex-col items-center gap-3 pt-4">
              <Button 
                size="lg"
                className="bg-[#0F4C3A] hover:bg-[#0d3f30] text-white text-lg px-10 h-14 rounded-xl font-semibold shadow-lg shadow-[#0F4C3A]/20"
                onClick={() => navigate('/pricing')}
                data-testid="hero-cta-btn"
              >
                Start Your 14-Day Trial
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
              <p className="text-sm text-[#57534E]">
                Credit card required • Cancel anytime • 2-minute setup
              </p>
            </div>
          </motion.div>

          {/* Dashboard Screenshot */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="mt-16"
          >
            <p className="text-center text-sm font-medium text-[#0F4C3A] mb-4 uppercase tracking-wide">
              Your daily revenue protection system.
            </p>
            <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl overflow-hidden">
              {/* Browser chrome */}
              <div className="bg-stone-100 px-4 py-3 flex items-center gap-2 border-b border-stone-200">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                  <div className="w-3 h-3 rounded-full bg-green-400"></div>
                </div>
                <div className="flex-1 text-center">
                  <div className="inline-block bg-white rounded-md px-4 py-1 text-xs text-[#57534E]">
                    app.nudgelead.com/app/dashboard
                  </div>
                </div>
              </div>
              
              {/* Mock Dashboard */}
              <div className="p-6 md:p-8 bg-[#FAFAF9]">
                <div className="flex flex-col md:flex-row gap-6">
                  {/* Momentum Session Card */}
                  <div className="flex-1 bg-[#0F4C3A] rounded-xl p-6 text-white">
                    <div className="flex items-center gap-2 mb-4">
                      <Zap className="w-5 h-5" />
                      <span className="text-sm font-medium opacity-80 uppercase tracking-wide">Today's Momentum Session</span>
                    </div>
                    <div className="text-3xl font-bold mb-1">3 Follow-Ups</div>
                    <div className="text-sm opacity-70 mb-6">~4 mins to complete</div>
                    <Button className="bg-white text-[#0F4C3A] hover:bg-stone-100 font-semibold">
                      Start Session
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                  
                  {/* FIS Score Card */}
                  <div className="flex-1 bg-white rounded-xl border border-stone-200 p-6">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-sm font-medium text-[#57534E] uppercase tracking-wide">Follow-Up Intelligence Score</span>
                      <TrendingUp className="w-5 h-5 text-emerald-500" />
                    </div>
                    <div className="flex items-baseline gap-3 mb-2">
                      <span className="text-5xl font-bold text-[#1C1917]">87</span>
                      <span className="text-emerald-500 font-semibold">+5</span>
                    </div>
                    <div className="inline-block px-3 py-1 bg-emerald-100 text-emerald-700 text-sm font-semibold rounded-full">
                      Strong Performer
                    </div>
                  </div>
                </div>
                
                {/* AI Message Preview */}
                <div className="mt-6 bg-white rounded-xl border border-stone-200 p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <MessageSquare className="w-5 h-5 text-[#0F4C3A]" />
                    <span className="text-sm font-medium text-[#57534E]">AI-Generated Follow-Up</span>
                  </div>
                  <div className="bg-stone-50 rounded-lg p-4 text-sm text-[#57534E]">
                    <p className="mb-2"><strong>To:</strong> Sarah Mitchell</p>
                    <p>"Hi Sarah, I wanted to follow up on our conversation about the Westside property. I know you mentioned wanting to schedule a second viewing..."</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ===== THE HIDDEN INCOME LEAK ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 bg-[#1C1917]">
        <div className="max-w-4xl mx-auto">
          <AnimatedSection className="space-y-8">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white leading-tight" style={{ fontFamily: 'Manrope, sans-serif' }}>
                You're not losing leads.
                <br />
                <span className="text-[#E8F3F1]">You're losing follow-up consistency.</span>
              </h2>
            </motion.div>
            
            <motion.p variants={fadeInUp} className="text-lg text-stone-400 text-center max-w-2xl mx-auto">
              Warm leads go cold fast. If you manage 40–100 leads at any given time and miss follow-ups 
              on just 10–20% of them, that's thousands in potential income quietly disappearing.
            </motion.p>

            <motion.div variants={fadeInUp} className="pt-8">
              <div className="text-center mb-6">
                <span className="text-sm font-semibold text-emerald-400 uppercase tracking-wide">Your competitors are:</span>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                {[
                  "Sending the extra message",
                  "Making the extra call",
                  "Staying top of mind"
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 bg-white/5 rounded-xl px-5 py-4">
                    <Check className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <span className="text-white font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.p variants={fadeInUp} className="text-center text-stone-400 pt-6 text-lg">
              Consistency compounds. Inconsistent follow-up compounds too — <em>just in the wrong direction.</em>
            </motion.p>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== WHY CRMs DON'T FIX THIS ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                CRMs organize deals.
                <br />
                <span className="text-[#57534E]">They don't ensure execution.</span>
              </h2>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <motion.div variants={fadeInUp} className="space-y-6">
                <p className="text-lg text-[#57534E]">You still:</p>
                <div className="space-y-4">
                  {[
                    "Forget who's due",
                    "Delay follow-ups",
                    "Overthink what to write",
                    "Let \"tomorrow\" turn into next week"
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                        <X className="w-4 h-4 text-red-500" />
                      </div>
                      <span className="text-[#1C1917] font-medium">{item}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div variants={fadeInUp} className="bg-[#E8F3F1] rounded-2xl p-8">
                <div className="space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-[#0F4C3A] flex items-center justify-center flex-shrink-0">
                      <Target className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-[#1C1917] mb-2">CRMs track data.</h3>
                      <p className="text-[#57534E]">They store information but don't tell you what to do with it.</p>
                    </div>
                  </div>
                  <div className="border-t border-[#0F4C3A]/10 pt-6">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-[#0F4C3A] flex items-center justify-center flex-shrink-0">
                        <Zap className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-[#0F4C3A] mb-2">NudgeLead drives daily action.</h3>
                        <p className="text-[#57534E]">It tells you exactly who to contact, when, and what to say.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== THE DAILY REVENUE ENGINE ===== */}
      <section id="how-it-works" className="py-20 md:py-28 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Every morning, NudgeLead builds
                <br />
                <span className="text-[#0F4C3A]">your Momentum Session.</span>
              </h2>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-12 items-center">
              <motion.div variants={fadeInUp} className="space-y-6">
                <p className="text-lg text-[#57534E]">When you log in, you see:</p>
                <div className="space-y-5">
                  {[
                    "Exactly how many follow-ups are due",
                    "How long it will take",
                    "The message ready to send",
                    "A single \"Start Session\" button"
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-[#E8F3F1] flex items-center justify-center flex-shrink-0">
                        <Check className="w-5 h-5 text-[#0F4C3A]" />
                      </div>
                      <span className="text-[#1C1917] font-medium text-lg">{item}</span>
                    </div>
                  ))}
                </div>
                
                <div className="pt-6 space-y-2">
                  <p className="text-[#57534E] font-medium">No digging.</p>
                  <p className="text-[#57534E] font-medium">No sorting.</p>
                  <p className="text-[#57534E] font-medium">No decision fatigue.</p>
                  <p className="text-[#0F4C3A] font-bold text-lg">Just execution.</p>
                </div>
              </motion.div>

              {/* Momentum Session Screenshot */}
              <motion.div variants={fadeInUp}>
                <div className="bg-[#0F4C3A] rounded-2xl p-8 shadow-2xl">
                  <div className="flex items-center gap-2 mb-6">
                    <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                      <Zap className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-white/60 text-xs uppercase tracking-wide">Today's Momentum Session</div>
                      <div className="text-white/60 text-xs">Ready to execute</div>
                    </div>
                  </div>
                  <div className="text-white text-4xl font-bold mb-1">2 follow-ups</div>
                  <div className="flex items-center gap-2 text-white/70 mb-8">
                    <Clock className="w-4 h-4" />
                    <span>~3 mins</span>
                  </div>
                  <Button className="w-full bg-white text-[#0F4C3A] hover:bg-stone-100 h-12 font-semibold text-lg">
                    <Play className="w-5 h-5 mr-2" />
                    Start Session
                  </Button>
                </div>
              </motion.div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== WHAT ACTUALLY INCREASES YOUR INCOME ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 bg-[#F5F3EF]">
        <div className="max-w-4xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                There are only three ways
                <br />
                to grow sales income:
              </h2>
            </motion.div>

            <motion.div variants={fadeInUp} className="grid md:grid-cols-3 gap-6">
              {[
                { num: "1", title: "More leads", desc: "What most chase" },
                { num: "2", title: "Higher close rate", desc: "Harder to improve" },
                { num: "3", title: "Faster pipeline velocity", desc: "Often overlooked" }
              ].map((item, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 border border-stone-200">
                  <div className="w-10 h-10 rounded-full bg-[#E8F3F1] flex items-center justify-center text-[#0F4C3A] font-bold mb-4">
                    {item.num}
                  </div>
                  <h3 className="text-xl font-bold text-[#1C1917] mb-1">{item.title}</h3>
                  <p className="text-sm text-[#57534E]">{item.desc}</p>
                </div>
              ))}
            </motion.div>

            <motion.div variants={fadeInUp} className="text-center space-y-4 pt-4">
              <p className="text-lg text-[#57534E]">
                Most salespeople chase more leads.
              </p>
              <p className="text-xl text-[#1C1917] font-semibold">
                Elite operators improve follow-up consistency — which increases close rate <em>and</em> pipeline velocity.
              </p>
              <p className="text-[#0F4C3A] font-bold text-lg pt-2">
                NudgeLead strengthens the lever most people ignore.
              </p>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== NEVER MISS A MESSAGE OPPORTUNITY ===== */}
      <section id="features" className="py-20 md:py-28 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Follow up without hesitation.
              </h2>
              <p className="text-lg text-[#57534E] max-w-2xl mx-auto">
                When it's time to reach out, NudgeLead drafts a follow-up message based on 
                your notes, lead history, and context.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-8 items-start">
              {/* Actions */}
              <motion.div variants={fadeInUp} className="space-y-6">
                <p className="text-lg text-[#57534E]">You can:</p>
                <div className="space-y-4">
                  {[
                    { icon: Send, label: "Send", desc: "Opens directly in your email or text app" },
                    { icon: Edit3, label: "Edit", desc: "Customize the message to your voice" },
                    { icon: RefreshCw, label: "Regenerate", desc: "Get a fresh AI-written version" }
                  ].map((item, i) => (
                    <div key={i} className="flex items-start gap-4 p-4 bg-white rounded-xl border border-stone-200">
                      <div className="w-10 h-10 rounded-lg bg-[#E8F3F1] flex items-center justify-center flex-shrink-0">
                        <item.icon className="w-5 h-5 text-[#0F4C3A]" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-[#1C1917]">{item.label}</h4>
                        <p className="text-sm text-[#57534E]">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-[#E8F3F1] rounded-xl p-4 mt-6">
                  <p className="text-[#0F4C3A] font-medium">
                    You stay in control. AI removes friction.
                  </p>
                </div>
              </motion.div>

              {/* Message Preview */}
              <motion.div variants={fadeInUp}>
                <div className="bg-white rounded-2xl border border-stone-200 shadow-xl overflow-hidden">
                  <div className="bg-stone-50 px-6 py-4 border-b border-stone-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#0F4C3A] flex items-center justify-center text-white font-semibold">
                        SM
                      </div>
                      <div>
                        <div className="font-semibold text-[#1C1917]">Sarah Mitchell</div>
                        <div className="text-sm text-[#57534E]">Actively looking • Westside area</div>
                      </div>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div>
                      <div className="text-xs font-medium text-[#A8A29E] uppercase tracking-wide mb-2">Notes</div>
                      <p className="text-sm text-[#57534E] bg-stone-50 rounded-lg p-3">
                        "Interested in 3-4 bedroom homes. Budget $650k. Preapproved. Wants to move by summer."
                      </p>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[#A8A29E] uppercase tracking-wide mb-2">Draft Message</div>
                      <div className="bg-[#E8F3F1] rounded-lg p-4 text-[#1C1917] text-sm leading-relaxed">
                        <p>Hi Sarah,</p>
                        <p className="mt-2">I wanted to follow up and share a few new listings that just hit the market in the Westside area — all 3-4 bedrooms within your budget...</p>
                      </div>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <Button className="bg-[#0F4C3A] hover:bg-[#0d3f30] text-white flex-1">
                        <Send className="w-4 h-4 mr-2" />
                        Send
                      </Button>
                      <Button variant="outline" className="border-stone-200">
                        <Edit3 className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button variant="outline" className="border-stone-200">
                        <RefreshCw className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== PHONE FOLLOW-UPS ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <motion.div variants={fadeInUp} className="space-y-6">
                <h2 className="text-3xl sm:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Prefer calling your leads?
                </h2>
                <p className="text-lg text-[#57534E]">
                  NudgeLead also generates phone follow-up scripts.
                </p>
                <p className="text-[#57534E]">
                  If you'd rather pick up the phone, you'll receive:
                </p>
                <div className="space-y-4">
                  {[
                    "A suggested call follow-up date",
                    "A personalized call script based on your notes",
                    "A recommended next touchpoint after the call"
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-[#0F4C3A]" />
                      <span className="text-[#1C1917]">{item}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[#57534E] pt-4">
                  Whether you email, text, or call — NudgeLead gives you the structure and messaging to stay consistent.
                </p>
              </motion.div>

              <motion.div variants={fadeInUp}>
                <div className="bg-stone-50 rounded-2xl p-6 border border-stone-200">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-xl bg-[#0F4C3A] flex items-center justify-center">
                      <Phone className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="font-semibold text-[#1C1917]">Phone Script</div>
                      <div className="text-sm text-[#57534E]">For: Mike Johnson</div>
                    </div>
                  </div>
                  <div className="space-y-3 text-sm text-[#57534E]">
                    <div className="flex items-start gap-3">
                      <span className="text-[#0F4C3A] font-bold">1.</span>
                      <span>Open with: "Hi Mike, this is [Name] from [Company]. Is now a good time for a quick chat?"</span>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="text-[#0F4C3A] font-bold">2.</span>
                      <span>Reference previous conversation about pre-approval timeline</span>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="text-[#0F4C3A] font-bold">3.</span>
                      <span>Ask: "Have you had a chance to review the listings I sent?"</span>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="text-[#0F4C3A] font-bold">4.</span>
                      <span>Offer to schedule in-person showing this week</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== FOLLOW-UP INTELLIGENCE SCORE ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 bg-[#0F4C3A]">
        <div className="max-w-5xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
                What gets measured improves.
              </h2>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-12 items-center">
              <motion.div variants={fadeInUp} className="space-y-6">
                <p className="text-lg text-[#A7C4BC]">NudgeLead tracks:</p>
                <div className="space-y-4">
                  {[
                    "On-time follow-ups",
                    "Overdue leads",
                    "Completion rate",
                    "Weekly improvement trends"
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <BarChart3 className="w-5 h-5 text-emerald-400" />
                      <span className="text-white font-medium">{item}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[#A7C4BC] pt-4">
                  You receive a Follow-Up Intelligence Score and status level such as:
                </p>
                <div className="inline-block bg-emerald-500/20 text-emerald-300 px-4 py-2 rounded-full font-bold">
                  Elite Operator
                </div>
                <p className="text-[#A7C4BC]">
                  This turns follow-up into a measurable performance system — not guesswork.
                </p>
              </motion.div>

              {/* FIS Screenshot */}
              <motion.div variants={fadeInUp}>
                <div className="bg-white rounded-2xl p-8">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-sm font-medium text-[#57534E] uppercase tracking-wide">Follow-Up Intelligence Score</span>
                    <div className="flex items-center gap-1 text-emerald-500 font-semibold">
                      <TrendingUp className="w-4 h-4" />
                      <span>+8</span>
                    </div>
                  </div>
                  <div className="text-center mb-6">
                    <div className="text-7xl font-bold text-[#1C1917]">100</div>
                    <div className="inline-block mt-3 px-4 py-2 bg-emerald-100 text-emerald-700 text-sm font-bold rounded-full">
                      Elite Operator
                    </div>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-[#57534E]">On-Time Rate</span>
                      <span className="font-semibold text-[#1C1917]">98%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#57534E]">Overdue</span>
                      <span className="font-semibold text-emerald-600">0</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#57534E]">Weekly Completion</span>
                      <span className="font-semibold text-[#1C1917]">12/12</span>
                    </div>
                  </div>
                  <div className="mt-6 pt-4 border-t border-stone-100">
                    <p className="text-sm text-[#57534E]">
                      <strong className="text-[#0F4C3A]">Tip:</strong> Maintain consistency to keep your elite status.
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== REAL ROI ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                You don't need dramatic improvement.
                <br />
                <span className="text-[#0F4C3A]">You need consistent execution.</span>
              </h2>
            </motion.div>

            <motion.div variants={fadeInUp} className="bg-[#E8F3F1] rounded-2xl p-8 md:p-12">
              <p className="text-lg text-[#1C1917] text-center mb-8">
                If one additional follow-up per week leads to:
              </p>
              <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto mb-8">
                <div className="bg-white rounded-xl p-6 text-center">
                  <div className="text-3xl font-bold text-[#0F4C3A] mb-2">+1</div>
                  <div className="text-[#57534E]">Extra appointment per month</div>
                </div>
                <div className="bg-white rounded-xl p-6 text-center">
                  <div className="text-3xl font-bold text-[#0F4C3A] mb-2">+1</div>
                  <div className="text-[#57534E]">Additional closed deal per quarter</div>
                </div>
              </div>
              <p className="text-xl text-[#0F4C3A] font-bold text-center">
                NudgeLead pays for itself many times over.
              </p>
            </motion.div>

            <motion.div variants={fadeInUp} className="text-center space-y-2 pt-4">
              <p className="text-lg text-[#57534E]">This is not about doing more.</p>
              <p className="text-2xl font-bold text-[#1C1917]">It's about missing less.</p>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== WHO IT'S FOR ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Built for income-dependent operators.
              </h2>
            </motion.div>

            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[
                "Real estate agents",
                "Loan officers",
                "Sales reps",
                "Consultants",
                "Founders",
                "Anyone managing warm leads manually or in a CRM"
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3 p-4 bg-stone-50 rounded-xl">
                  <CheckCircle2 className="w-5 h-5 text-[#0F4C3A] flex-shrink-0" />
                  <span className="text-[#1C1917] font-medium">{item}</span>
                </div>
              ))}
            </motion.div>

            <motion.p variants={fadeInUp} className="text-center text-xl text-[#0F4C3A] font-semibold pt-4">
              If your income depends on follow-up, this system protects it.
            </motion.p>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section id="faq" className="py-20 md:py-28 px-4 sm:px-6 bg-[#FAFAF9]">
        <div className="max-w-3xl mx-auto">
          <AnimatedSection className="space-y-12">
            <motion.div variants={fadeInUp} className="text-center">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Frequently Asked Questions
              </h2>
            </motion.div>

            <div className="bg-white rounded-2xl border border-stone-200 divide-y divide-stone-200 overflow-hidden">
              {faqs.map((faq, i) => (
                <FAQItem
                  key={i}
                  question={faq.question}
                  answer={faq.answer}
                  isOpen={openFAQ === i}
                  onClick={() => setOpenFAQ(openFAQ === i ? -1 : i)}
                />
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== OFFER ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <AnimatedSection className="space-y-8">
            <motion.div variants={fadeInUp} className="text-center space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                14 Days to Improve Your Close Rate
              </h2>
            </motion.div>

            <motion.div variants={fadeInUp} className="bg-white rounded-3xl border border-stone-200 shadow-xl overflow-hidden">
              <div className="p-8 md:p-10 space-y-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  {[
                    "Daily Momentum Sessions",
                    "AI follow-up timing",
                    "AI-written email and text messages",
                    "AI-generated phone scripts",
                    "Direct send functionality",
                    "Follow-Up Intelligence Score",
                    "Improvement insights",
                    "Unlimited leads"
                  ].map((feature, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-[#0F4C3A] flex-shrink-0" />
                      <span className="text-[#1C1917]">{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-stone-50 p-8 md:p-10 border-t border-stone-200">
                <div className="text-center space-y-4">
                  <div className="flex items-baseline justify-center gap-2">
                    <span className="text-4xl font-bold text-[#1C1917]">$29</span>
                    <span className="text-[#57534E]">/month after trial</span>
                  </div>
                  <Button 
                    size="lg"
                    className="w-full sm:w-auto bg-[#0F4C3A] hover:bg-[#0d3f30] text-white text-lg px-12 h-14 rounded-xl font-semibold"
                    onClick={() => navigate('/pricing')}
                    data-testid="offer-cta-btn"
                  >
                    Start Your 14-Day Trial
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                  <p className="text-sm text-[#57534E]">
                    Credit card required • Cancel anytime
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* ===== FINAL SECTION ===== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 bg-[#1C1917]">
        <div className="max-w-3xl mx-auto text-center">
          <AnimatedSection className="space-y-8">
            <motion.div variants={fadeInUp} className="space-y-4">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
                The fortune is in the follow-up.
              </h2>
              <p className="text-lg text-stone-400 max-w-xl mx-auto">
                While others let leads drift…
                <br />
                You'll be the one staying consistent.
              </p>
              <p className="text-xl text-white font-semibold pt-4">
                Start protecting your revenue today.
              </p>
            </motion.div>
            
            <motion.div variants={fadeInUp} className="space-y-3 pt-4">
              <Button 
                size="lg"
                className="bg-white text-[#0F4C3A] hover:bg-stone-100 text-lg px-10 h-14 rounded-xl font-semibold shadow-lg"
                onClick={() => navigate('/pricing')}
                data-testid="final-cta-btn"
              >
                Start Your 14-Day Trial
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 border-t border-stone-100 bg-[#FAFAF9]">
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
