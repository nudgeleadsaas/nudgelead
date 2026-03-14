import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Check,
  ChevronDown,
  AlertTriangle,
  Bell,
  Users,
  DollarSign,
  Clock,
  Target,
  Zap,
  Shield,
  Phone,
  Mail,
  MessageSquare,
  Plus,
  Calendar,
  TrendingUp,
  X
} from "lucide-react";

// Mock product images
const IMAGES = {
  dashboard: "https://static.prod-images.emergentagent.com/jobs/61bec23d-04c4-4015-8c75-41bc59c6b931/images/1f73b422e78eb7a0e3dcc7eb470effed478ba30dcb578b6f91e40be9e0fbb62b.png",
  followUpList: "https://static.prod-images.emergentagent.com/jobs/61bec23d-04c4-4015-8c75-41bc59c6b931/images/8aaaf56f482b400098d1f0012ef8bc104701de0fa4ede0b39ed3614908da2ffd.png",
  mobileNotification: "https://static.prod-images.emergentagent.com/jobs/61bec23d-04c4-4015-8c75-41bc59c6b931/images/f53ad73128a630870ceace56770793ea6f30171975c766253560f627b7d74e0f.png",
  addLeadForm: "https://static.prod-images.emergentagent.com/jobs/61bec23d-04c4-4015-8c75-41bc59c6b931/images/bf69f5b762ab274a5fce97cde42e0f763c44e12bbc7e4293fd82c27f353666f8.png"
};

export const RealEstateLanding = () => {
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleStartTrial = () => {
    navigate("/pricing");
  };

  return (
    <div className="min-h-screen bg-white" data-testid="real-estate-landing">
      {/* Sticky Navigation */}
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled ? "bg-white/95 backdrop-blur-md shadow-sm" : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 md:h-20">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-[#0F4C3A] rounded-lg flex items-center justify-center">
                <Bell className="w-4 h-4 text-white" />
              </div>
              <span className="text-xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                NudgeLead
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                onClick={() => navigate("/")}
                className="hidden md:flex text-[#57534E] hover:text-[#1C1917]"
              >
                Sign In
              </Button>
              <Button
                onClick={handleStartTrial}
                className="bg-[#0F4C3A] hover:bg-[#0a3328] text-white rounded-full px-6"
              >
                Start Free Trial
              </Button>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 md:pt-40 md:pb-32 overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#F8FAF9] via-white to-[#FEF9F6]" />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            {/* Left content */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <Badge className="bg-red-100 text-red-700 mb-6 text-sm font-medium px-3 py-1">
                <AlertTriangle className="w-3.5 h-3.5 mr-1.5" />
                For Real Estate Agents
              </Badge>
              
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-[#1C1917] leading-tight mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Stop Losing Commissions Because a Lead{" "}
                <span className="text-[#D97757]">Slipped Through the Cracks</span>
              </h1>
              
              <p className="text-lg md:text-xl text-[#57534E] mb-8 leading-relaxed">
                Real estate agents spend thousands every year on paid leads.
                But most deals are lost because follow-ups stop too soon.
                <br /><br />
                <strong className="text-[#1C1917]">NudgeLead reminds you exactly when to follow up</strong> so no opportunity gets forgotten.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <Button
                  onClick={handleStartTrial}
                  size="lg"
                  className="h-14 px-8 text-lg bg-[#0F4C3A] hover:bg-[#0a3328] text-white rounded-full shadow-lg shadow-[#0F4C3A]/20"
                  data-testid="hero-cta-btn"
                >
                  Start Free 14-Day Trial
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </div>
              
              <p className="text-sm text-[#A8A29E]">
                No credit card required
              </p>
            </motion.div>
            
            {/* Right - Dashboard mockup */}
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative"
            >
              <div className="relative">
                {/* Glow effect */}
                <div className="absolute -inset-4 bg-gradient-to-r from-[#0F4C3A]/10 to-[#D97757]/10 rounded-3xl blur-2xl" />
                
                {/* Dashboard image */}
                <img
                  src={IMAGES.dashboard}
                  alt="NudgeLead Dashboard"
                  className="relative rounded-2xl shadow-2xl border border-stone-200"
                />
                
                {/* Floating notification */}
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 1, duration: 0.5 }}
                  className="absolute -bottom-6 -left-6 md:-left-12 bg-white rounded-xl shadow-lg border border-stone-100 p-4 max-w-[260px]"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Bell className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1C1917]">Follow up with Sarah</p>
                      <p className="text-xs text-[#A8A29E]">Zillow Lead • 7 days since contact</p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </div>
        
        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 hidden md:flex flex-col items-center gap-2"
        >
          <span className="text-sm text-[#A8A29E]">Learn more</span>
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
          >
            <ChevronDown className="w-5 h-5 text-[#A8A29E]" />
          </motion.div>
        </motion.div>
      </section>

      {/* Problem Section */}
      <section className="py-20 md:py-32 bg-[#1C1917]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Paid Leads Are Expensive.
              <br />
              <span className="text-[#D97757]">Lost Deals Are Even Worse.</span>
            </h2>
          </motion.div>
          
          <div className="grid md:grid-cols-2 gap-8 mb-16">
            {[
              {
                icon: DollarSign,
                title: "Zillow and Realtor leads can cost $30–$200 each",
                color: "text-red-400"
              },
              {
                icon: X,
                title: "Many agents follow up once or twice and then move on",
                color: "text-amber-400"
              },
              {
                icon: Clock,
                title: "Busy schedules make it easy to forget older leads",
                color: "text-blue-400"
              },
              {
                icon: Target,
                title: "The agent who follows up the most usually wins the deal",
                color: "text-emerald-400"
              }
            ].map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="flex items-start gap-4 bg-white/5 rounded-xl p-6"
              >
                <div className={`w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 ${item.color}`}>
                  <item.icon className="w-6 h-6" />
                </div>
                <p className="text-lg text-stone-300 leading-relaxed">{item.title}</p>
              </motion.div>
            ))}
          </div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="bg-gradient-to-r from-[#D97757]/20 to-transparent border-l-4 border-[#D97757] rounded-r-xl p-6 md:p-8"
          >
            <p className="text-xl md:text-2xl text-white leading-relaxed">
              Most deals aren't lost because the lead wasn't interested.
              <br />
              <strong className="text-[#D97757]">They're lost because someone else followed up more consistently.</strong>
            </p>
          </motion.div>
        </div>
      </section>

      {/* Solution Section */}
      <section className="py-20 md:py-32 bg-gradient-to-b from-white to-[#F8FAF9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            {/* Left - Image */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="order-2 lg:order-1"
            >
              <img
                src={IMAGES.followUpList}
                alt="Today's Follow-Ups"
                className="rounded-2xl shadow-xl border border-stone-200"
              />
            </motion.div>
            
            {/* Right - Content */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="order-1 lg:order-2"
            >
              <Badge className="bg-emerald-100 text-emerald-700 mb-6">
                <Zap className="w-3.5 h-3.5 mr-1.5" />
                The Solution
              </Badge>
              
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
                NudgeLead Makes Sure Every Lead Gets Followed Up
              </h2>
              
              <p className="text-lg text-[#57534E] mb-8 leading-relaxed">
                NudgeLead is a lightweight follow-up system built specifically for real estate agents.
                <br /><br />
                It tracks your leads and reminds you when it's time to reach out again—so opportunities don't disappear.
              </p>
              
              <div className="space-y-4">
                {[
                  "Smart follow-up reminders",
                  "Track all your leads in one place",
                  "Prevent expensive paid leads from going cold",
                  "Convert more conversations into commissions"
                ].map((benefit, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.1 }}
                    className="flex items-center gap-3"
                  >
                    <div className="w-6 h-6 rounded-full bg-[#0F4C3A] flex items-center justify-center flex-shrink-0">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-[#1C1917] font-medium">{benefit}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-20 md:py-32 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <Badge className="bg-[#E8F3F1] text-[#0F4C3A] mb-6">
              How It Works
            </Badge>
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Simple as 1-2-3-4
            </h2>
          </motion.div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                step: "1",
                title: "Add a lead",
                description: "Enter your lead's info in seconds",
                icon: Plus,
                color: "bg-blue-100 text-blue-600"
              },
              {
                step: "2",
                title: "Auto-schedule reminders",
                description: "NudgeLead schedules follow-ups automatically",
                icon: Calendar,
                color: "bg-purple-100 text-purple-600"
              },
              {
                step: "3",
                title: "Get reminded",
                description: "Receive simple reminders when it's time to reach out",
                icon: Bell,
                color: "bg-amber-100 text-amber-600"
              },
              {
                step: "4",
                title: "Close more deals",
                description: "More follow-up = more conversations = more commissions",
                icon: TrendingUp,
                color: "bg-emerald-100 text-emerald-600"
              }
            ].map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="relative"
              >
                {/* Connector line */}
                {index < 3 && (
                  <div className="hidden lg:block absolute top-12 left-full w-full h-0.5 bg-stone-200 -z-10" />
                )}
                
                <div className="bg-[#FAFAF9] rounded-2xl p-6 h-full border border-stone-100">
                  <div className={`w-14 h-14 rounded-xl ${item.color} flex items-center justify-center mb-4`}>
                    <item.icon className="w-7 h-7" />
                  </div>
                  <div className="text-sm font-semibold text-[#0F4C3A] mb-2">Step {item.step}</div>
                  <h3 className="text-xl font-bold text-[#1C1917] mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
                    {item.title}
                  </h3>
                  <p className="text-[#57534E]">{item.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Today's Follow Ups Mockup Section */}
      <section className="py-20 md:py-32 bg-[#F8FAF9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-[#1C1917] mb-4" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Your Daily Follow-Up Dashboard
            </h2>
            <p className="text-lg text-[#57534E]">
              See exactly who needs your attention today
            </p>
          </motion.div>
          
          {/* Custom Follow-Up UI Mockup */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-3xl mx-auto"
          >
            <div className="bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
              {/* Header */}
              <div className="bg-[#0F4C3A] px-6 py-4">
                <h3 className="text-white font-semibold text-lg">Today's Follow-Ups</h3>
                <p className="text-white/70 text-sm">3 leads need your attention</p>
              </div>
              
              {/* Lead list */}
              <div className="divide-y divide-stone-100">
                {[
                  {
                    name: "Sarah M",
                    source: "Zillow Lead",
                    lastContact: "7 days ago",
                    action: "Send quick check-in text",
                    urgency: "high",
                    color: "bg-red-100 text-red-700"
                  },
                  {
                    name: "Mike T",
                    source: "Facebook Lead",
                    lastContact: "3 days ago",
                    action: "Call",
                    urgency: "medium",
                    color: "bg-amber-100 text-amber-700"
                  },
                  {
                    name: "Amanda L",
                    source: "Open House Lead",
                    lastContact: "10 days ago",
                    action: "Follow-up email",
                    urgency: "high",
                    color: "bg-red-100 text-red-700"
                  }
                ].map((lead, index) => (
                  <div key={index} className="px-6 py-4 hover:bg-stone-50 transition-colors">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-[#E8F3F1] rounded-full flex items-center justify-center">
                          <span className="text-[#0F4C3A] font-semibold">{lead.name.split(" ").map(n => n[0]).join("")}</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#1C1917]">{lead.name}</span>
                            <Badge variant="outline" className="text-xs">{lead.source}</Badge>
                          </div>
                          <p className="text-sm text-[#A8A29E]">Last contact: {lead.lastContact}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge className={`${lead.color} mb-1`}>{lead.action}</Badge>
                        <div className="flex justify-end gap-2 mt-2">
                          <button className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center transition-colors">
                            <Phone className="w-4 h-4 text-[#57534E]" />
                          </button>
                          <button className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center transition-colors">
                            <MessageSquare className="w-4 h-4 text-[#57534E]" />
                          </button>
                          <button className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center transition-colors">
                            <Mail className="w-4 h-4 text-[#57534E]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Mobile Notification Section */}
      <section className="py-20 md:py-32 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            {/* Left - Content */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <Badge className="bg-blue-100 text-blue-700 mb-6">
                <Bell className="w-3.5 h-3.5 mr-1.5" />
                Smart Reminders
              </Badge>
              
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Never Miss a Follow-Up Again
              </h2>
              
              <p className="text-lg text-[#57534E] mb-8 leading-relaxed">
                Get timely reminders on your phone, via email, or in your daily summary. 
                NudgeLead makes sure you never forget a lead—even when you're busy showing houses.
              </p>
              
              <div className="space-y-4">
                {[
                  "Morning daily summary emails",
                  "Push notifications on mobile",
                  "In-app reminders",
                  "Snooze for later if you're busy"
                ].map((feature, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <Check className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[#1C1917]">{feature}</span>
                  </div>
                ))}
              </div>
            </motion.div>
            
            {/* Right - Mobile mockup */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex justify-center"
            >
              <img
                src={IMAGES.mobileNotification}
                alt="Mobile Notification"
                className="max-w-sm rounded-3xl shadow-2xl"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* ROI Calculator Section */}
      <section className="py-20 md:py-32 bg-gradient-to-br from-[#0F4C3A] to-[#1a6b52]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4" style={{ fontFamily: 'Manrope, sans-serif' }}>
              How Much Are Missed Follow-Ups Costing You?
            </h2>
            <p className="text-lg text-white/70 max-w-2xl mx-auto">
              Let's do some quick math...
            </p>
          </motion.div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-center"
            >
              <div className="text-4xl font-bold text-white mb-2">10</div>
              <div className="text-white/70">leads per month</div>
            </motion.div>
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-center"
            >
              <div className="text-4xl font-bold text-[#D97757] mb-2">1</div>
              <div className="text-white/70">extra deal per year</div>
            </motion.div>
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-center"
            >
              <div className="text-4xl font-bold text-emerald-400 mb-2">$7,500</div>
              <div className="text-white/70">average commission</div>
            </motion.div>
          </div>
          
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
            className="mt-12 bg-white rounded-2xl p-8 md:p-12 max-w-3xl mx-auto text-center"
          >
            <div className="flex items-center justify-center gap-4 mb-6">
              <div>
                <div className="text-lg text-[#57534E]">Cost of NudgeLead for a year</div>
                <div className="text-3xl font-bold text-[#1C1917]">$348</div>
              </div>
              <ArrowRight className="w-8 h-8 text-[#0F4C3A]" />
              <div>
                <div className="text-lg text-[#57534E]">One extra closed deal</div>
                <div className="text-3xl font-bold text-[#0F4C3A]">$7,500+</div>
              </div>
            </div>
            
            <div className="text-2xl md:text-3xl font-bold text-[#0F4C3A]" style={{ fontFamily: 'Manrope, sans-serif' }}>
              That's more than <span className="text-[#D97757]">20× return</span> from a single extra deal.
            </div>
            <p className="text-[#57534E] mt-4">
              Even one saved deal pays for the system many times over.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Value Proposition Section */}
      <section className="py-20 md:py-32 bg-[#FEF9F6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-3xl mx-auto"
          >
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
              You Probably Don't Need More Leads
            </h2>
            <p className="text-xl text-[#57534E] leading-relaxed">
              Most agents already have leads sitting in their inbox that could become deals.
              <br /><br />
              <strong className="text-[#0F4C3A]">NudgeLead helps you convert more of the leads you already paid for.</strong>
            </p>
          </motion.div>
        </div>
      </section>

      {/* Trust Section - Lead Sources */}
      <section className="py-20 md:py-32 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <Badge className="bg-stone-100 text-stone-700 mb-6">
              <Shield className="w-3.5 h-3.5 mr-1.5" />
              Works With Your Leads
            </Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Built for Busy Real Estate Agents
            </h2>
          </motion.div>
          
          <div className="flex flex-wrap justify-center gap-4 max-w-3xl mx-auto">
            {[
              "Zillow leads",
              "Realtor.com leads",
              "Facebook leads",
              "Google PPC leads",
              "Open house leads",
              "Referrals"
            ].map((source, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
                className="bg-[#F8FAF9] border border-stone-200 rounded-full px-6 py-3 text-[#1C1917] font-medium"
              >
                {source}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 md:py-32 bg-[#F8FAF9]" id="pricing">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C1917] mb-4" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Simple Pricing
            </h2>
            <p className="text-lg text-[#57534E]">
              One plan. Everything included.
            </p>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-md mx-auto"
          >
            <div className="bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
              <div className="bg-[#0F4C3A] px-8 py-6 text-center">
                <Badge className="bg-white/20 text-white mb-2">Most Popular</Badge>
                <div className="text-white/80 text-lg">14-Day Free Trial</div>
                <div className="flex items-end justify-center gap-1 mt-2">
                  <span className="text-5xl font-bold text-white">$29</span>
                  <span className="text-white/70 mb-2">/month</span>
                </div>
                <div className="text-white/60 text-sm mt-1">after trial ends</div>
              </div>
              
              <div className="p-8">
                <div className="space-y-4 mb-8">
                  {[
                    "Unlimited leads",
                    "Unlimited reminders",
                    "AI follow-up suggestions",
                    "Daily email summaries",
                    "Mobile notifications",
                    "Cancel anytime"
                  ].map((feature, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3 h-3 text-emerald-600" />
                      </div>
                      <span className="text-[#1C1917]">{feature}</span>
                    </div>
                  ))}
                </div>
                
                <Button
                  onClick={handleStartTrial}
                  className="w-full h-14 text-lg bg-[#0F4C3A] hover:bg-[#0a3328] text-white rounded-xl"
                  data-testid="pricing-cta-btn"
                >
                  Start Free Trial
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
                
                <p className="text-center text-sm text-[#A8A29E] mt-4">
                  No credit card required to start
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 md:py-32 bg-gradient-to-br from-[#1C1917] to-[#292524]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center"
          >
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Don't Let Another Lead Go Cold
            </h2>
            <p className="text-xl text-stone-400 mb-10 max-w-2xl mx-auto">
              Every missed follow-up could be a lost commission.
              <br />
              Let NudgeLead remind you before that opportunity disappears.
            </p>
            
            <Button
              onClick={handleStartTrial}
              size="lg"
              className="h-16 px-10 text-lg bg-[#D97757] hover:bg-[#c5684a] text-white rounded-full shadow-lg shadow-[#D97757]/30"
              data-testid="final-cta-btn"
            >
              Start Your Free 14-Day Trial
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
            
            <p className="text-sm text-stone-500 mt-6">
              No credit card required • Cancel anytime
            </p>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-[#1C1917] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-[#0F4C3A] rounded-lg flex items-center justify-center">
                <Bell className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-bold text-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
                NudgeLead
              </span>
            </div>
            
            <div className="flex items-center gap-6 text-stone-400 text-sm">
              <a href="/terms" className="hover:text-white transition-colors">Terms of Service</a>
              <a href="/privacy" className="hover:text-white transition-colors">Privacy Policy</a>
              <span>© 2026 NudgeLead. All rights reserved.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default RealEstateLanding;
