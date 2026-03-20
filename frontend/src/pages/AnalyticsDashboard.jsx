import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  BarChart3, 
  Users, 
  MousePointerClick, 
  UserPlus, 
  TrendingUp,
  Menu,
  X,
  Globe,
  Monitor,
  Smartphone,
  Tablet,
  MapPin,
  ArrowRight,
  RefreshCw,
  Mail,
  Chrome,
  ExternalLink
} from "lucide-react";
import { format, parseISO, subDays } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// KPI Stat Card Component
const KPICard = ({ icon: Icon, label, value, subValue, color, trend }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-white rounded-2xl border border-stone-100 shadow-soft p-5"
    data-testid={`kpi-${label.toLowerCase().replace(/\s+/g, '-')}`}
  >
    <div className="flex items-start justify-between">
      <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      {trend && (
        <Badge className={`${trend > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {trend > 0 ? '+' : ''}{trend}%
        </Badge>
      )}
    </div>
    <div className="mt-4">
      <p className="text-2xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
        {value}
      </p>
      <p className="text-sm text-[#A8A29E] mt-1">{label}</p>
      {subValue && (
        <p className="text-xs text-[#57534E] mt-1">{subValue}</p>
      )}
    </div>
  </motion.div>
);

// Conversion Funnel Component
const ConversionFunnel = ({ data }) => {
  const steps = [
    { label: "Visitors", value: data.unique_visitors, icon: Users, color: "bg-blue-500" },
    { label: "Start Trial Clicks", value: data.start_trial_clicks, icon: MousePointerClick, color: "bg-amber-500" },
    { label: "Signups", value: data.signups, icon: UserPlus, color: "bg-green-500" },
  ];

  const getConversionRate = (current, previous) => {
    if (!previous || previous === 0) return 0;
    return ((current / previous) * 100).toFixed(1);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
      data-testid="conversion-funnel"
    >
      <h3 className="text-lg font-semibold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
        Conversion Funnel
      </h3>
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        {steps.map((step, index) => (
          <div key={step.label} className="flex items-center gap-4 w-full md:w-auto">
            <div className="flex-1 md:flex-none text-center">
              <div className={`w-14 h-14 rounded-2xl ${step.color} flex items-center justify-center mx-auto mb-2`}>
                <step.icon className="w-7 h-7 text-white" />
              </div>
              <p className="text-2xl font-bold text-[#1C1917]">{step.value}</p>
              <p className="text-sm text-[#A8A29E]">{step.label}</p>
            </div>
            {index < steps.length - 1 && (
              <div className="hidden md:flex flex-col items-center px-4">
                <ArrowRight className="w-6 h-6 text-[#D6D3D1]" />
                <p className="text-xs text-[#57534E] mt-1">
                  {getConversionRate(steps[index + 1].value, step.value)}%
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-6 pt-4 border-t border-stone-100">
        <div className="flex items-center justify-between">
          <span className="text-sm text-[#57534E]">Overall Conversion Rate (Visitor → Signup)</span>
          <Badge className="bg-[#0F4C3A] text-white">{data.conversion_rate}%</Badge>
        </div>
      </div>
    </motion.div>
  );
};

// Traffic Sources Chart
const TrafficSourcesChart = ({ sources }) => {
  const total = Object.values(sources).reduce((a, b) => a + b, 0);
  const colors = {
    Direct: "#0F4C3A",
    Organic: "#22C55E",
    Social: "#3B82F6",
    Referral: "#F59E0B"
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
      data-testid="traffic-sources"
    >
      <h3 className="text-lg font-semibold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
        Traffic Sources
      </h3>
      <div className="space-y-4">
        {Object.entries(sources).map(([source, count]) => {
          const percentage = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
          return (
            <div key={source} className="flex items-center gap-3">
              <div className="w-24 text-sm text-[#57534E]">{source}</div>
              <div className="flex-1 h-8 bg-stone-100 rounded-lg overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percentage}%` }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  className="h-full rounded-lg flex items-center justify-end pr-2"
                  style={{ backgroundColor: colors[source] || "#6B7280" }}
                >
                  {parseFloat(percentage) > 15 && (
                    <span className="text-xs text-white font-medium">{count}</span>
                  )}
                </motion.div>
              </div>
              <div className="w-16 text-right">
                <span className="text-sm font-medium text-[#1C1917]">{percentage}%</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 pt-4 border-t border-stone-100 flex items-center justify-between">
        <span className="text-sm text-[#A8A29E]">Total Sessions</span>
        <span className="font-semibold text-[#1C1917]">{total}</span>
      </div>
    </motion.div>
  );
};

// Device Breakdown
const DeviceBreakdown = ({ devices }) => {
  const total = Object.values(devices).reduce((a, b) => a + b, 0);
  const iconMap = {
    Desktop: Monitor,
    Mobile: Smartphone,
    Tablet: Tablet
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
      data-testid="device-breakdown"
    >
      <h3 className="text-lg font-semibold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
        Devices
      </h3>
      <div className="grid grid-cols-3 gap-4">
        {Object.entries(devices).map(([device, count]) => {
          const percentage = total > 0 ? ((count / total) * 100).toFixed(0) : 0;
          const IconComponent = iconMap[device] || Monitor;
          return (
            <div key={device} className="text-center p-4 bg-stone-50 rounded-xl">
              <IconComponent className="w-8 h-8 mx-auto mb-2 text-[#0F4C3A]" />
              <p className="text-xl font-bold text-[#1C1917]">{percentage}%</p>
              <p className="text-xs text-[#A8A29E]">{device}</p>
              <p className="text-xs text-[#57534E] mt-1">{count} visits</p>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

// Browser Breakdown
const BrowserBreakdown = ({ browsers }) => {
  const sortedBrowsers = Object.entries(browsers)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);
  const total = sortedBrowsers.reduce((acc, [, count]) => acc + count, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
      data-testid="browser-breakdown"
    >
      <h3 className="text-lg font-semibold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
        Top Browsers
      </h3>
      <div className="space-y-3">
        {sortedBrowsers.map(([browser, count]) => {
          const percentage = total > 0 ? ((count / total) * 100).toFixed(0) : 0;
          return (
            <div key={browser} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg">
              <div className="flex items-center gap-3">
                <Chrome className="w-5 h-5 text-[#57534E]" />
                <span className="text-sm font-medium text-[#1C1917]">{browser}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-[#57534E]">{count}</span>
                <Badge variant="outline">{percentage}%</Badge>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

// Top Locations
const TopLocations = ({ locations }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
      data-testid="top-locations"
    >
      <h3 className="text-lg font-semibold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
        Top Locations
      </h3>
      {locations.length === 0 ? (
        <p className="text-sm text-[#A8A29E] text-center py-4">No location data available</p>
      ) : (
        <div className="space-y-3">
          {locations.slice(0, 5).map((loc, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-stone-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#0F4C3A]/10 flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-[#0F4C3A]" />
                </div>
                <span className="text-sm font-medium text-[#1C1917]">{loc.location || "Unknown"}</span>
              </div>
              <Badge className="bg-stone-200 text-stone-700">{loc.count} visits</Badge>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

// Daily Trends Chart
const DailyTrendsChart = ({ dailyData, days }) => {
  // Generate array of dates for the period
  const dates = [];
  for (let i = days - 1; i >= 0; i--) {
    dates.push(format(subDays(new Date(), i), 'yyyy-MM-dd'));
  }

  const maxPageViews = Math.max(...dates.map(d => (dailyData[d]?.page_view || 0)), 1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
      data-testid="daily-trends"
    >
      <h3 className="text-lg font-semibold text-[#1C1917] mb-6" style={{ fontFamily: 'Manrope, sans-serif' }}>
        Daily Page Views
      </h3>
      <div className="flex items-end gap-1 h-40">
        {dates.map((date, index) => {
          const pageViews = dailyData[date]?.page_view || 0;
          const signups = dailyData[date]?.signup || 0;
          const height = maxPageViews > 0 ? (pageViews / maxPageViews) * 100 : 0;
          
          return (
            <div key={date} className="flex-1 flex flex-col items-center group relative">
              {/* Tooltip */}
              <div className="absolute bottom-full mb-2 hidden group-hover:block bg-[#1C1917] text-white text-xs rounded-lg p-2 whitespace-nowrap z-10">
                <p className="font-semibold">{format(parseISO(date), 'MMM d')}</p>
                <p>Views: {pageViews}</p>
                {signups > 0 && <p>Signups: {signups}</p>}
              </div>
              
              {/* Bar */}
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${height}%` }}
                transition={{ duration: 0.5, delay: index * 0.02 }}
                className="w-full bg-[#0F4C3A] rounded-t-sm min-h-[2px] cursor-pointer hover:bg-[#1a6b4f] transition-colors"
              />
              
              {/* Date label (show only some to avoid crowding) */}
              {(index === 0 || index === dates.length - 1 || index === Math.floor(dates.length / 2)) && (
                <p className="text-[10px] text-[#A8A29E] mt-2 transform -rotate-45 origin-top-left">
                  {format(parseISO(date), 'M/d')}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

export const AnalyticsDashboard = () => {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dateRange, setDateRange] = useState("7");
  const [sendingReport, setSendingReport] = useState(false);

  const fetchAnalytics = async (days = dateRange) => {
    try {
      const response = await axios.get(`${API}/analytics/summary?days=${days}`, { 
        withCredentials: true 
      });
      setAnalytics(response.data);
    } catch (error) {
      if (error.response?.status === 403) {
        toast.error("Access denied. Admin privileges required.");
        navigate("/app/dashboard");
      } else if (error.response?.status === 401) {
        toast.error("Please log in to continue.");
        navigate("/");
      } else {
        toast.error("Failed to load analytics data");
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchAnalytics();
  };

  const handleSendReport = async () => {
    setSendingReport(true);
    try {
      const response = await axios.post(`${API}/analytics/send-report`, {}, { 
        withCredentials: true 
      });
      toast.success(response.data.message || "Analytics report sent to your email!");
    } catch (error) {
      toast.error("Failed to send analytics report");
    } finally {
      setSendingReport(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0F4C3A]"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex">
      {/* Mobile Menu Button */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-xl shadow-md"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        data-testid="mobile-menu-btn"
      >
        {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-40 w-64 transform transition-transform duration-200 ease-in-out
        lg:relative lg:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <Sidebar />
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 lg:p-8 lg:ml-0 overflow-auto">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0F4C3A] flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl lg:text-3xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                    Analytics Dashboard
                  </h1>
                  <p className="text-sm text-[#57534E]">
                    Track visitors, conversions, and traffic sources
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                {/* Date Range Selector */}
                <Select value={dateRange} onValueChange={setDateRange}>
                  <SelectTrigger className="w-[140px]" data-testid="date-range-select">
                    <SelectValue placeholder="Select range" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Today</SelectItem>
                    <SelectItem value="7">Last 7 days</SelectItem>
                    <SelectItem value="14">Last 14 days</SelectItem>
                    <SelectItem value="30">Last 30 days</SelectItem>
                  </SelectContent>
                </Select>

                {/* Refresh Button */}
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  data-testid="refresh-btn"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </Button>

                {/* Send Report Button */}
                <Button
                  onClick={handleSendReport}
                  disabled={sendingReport}
                  className="bg-[#0F4C3A] hover:bg-[#0F4C3A]/90"
                  data-testid="send-report-btn"
                >
                  <Mail className="w-4 h-4 mr-2" />
                  {sendingReport ? "Sending..." : "Email Report"}
                </Button>
              </div>
            </div>
          </motion.div>

          {analytics && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <KPICard
                  icon={Users}
                  label="Unique Visitors"
                  value={analytics.unique_visitors}
                  color="bg-blue-500"
                />
                <KPICard
                  icon={BarChart3}
                  label="Page Views"
                  value={analytics.total_page_views}
                  color="bg-[#0F4C3A]"
                />
                <KPICard
                  icon={MousePointerClick}
                  label="Trial Clicks"
                  value={analytics.start_trial_clicks}
                  color="bg-amber-500"
                />
                <KPICard
                  icon={UserPlus}
                  label="Signups"
                  value={analytics.signups}
                  color="bg-green-500"
                />
                <KPICard
                  icon={TrendingUp}
                  label="Conversion Rate"
                  value={`${analytics.conversion_rate}%`}
                  subValue="Visitor → Signup"
                  color="bg-purple-500"
                />
              </div>

              {/* Conversion Funnel */}
              <div className="mb-6">
                <ConversionFunnel data={analytics} />
              </div>

              {/* Daily Trends */}
              <div className="mb-6">
                <DailyTrendsChart dailyData={analytics.daily_breakdown || {}} days={parseInt(dateRange)} />
              </div>

              {/* Traffic & Device Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <TrafficSourcesChart sources={analytics.traffic_sources || {}} />
                <DeviceBreakdown devices={analytics.devices || {}} />
              </div>

              {/* Browser & Location Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <BrowserBreakdown browsers={analytics.browsers || {}} />
                <TopLocations locations={analytics.locations || []} />
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default AnalyticsDashboard;
