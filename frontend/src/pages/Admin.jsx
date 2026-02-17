import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Users, 
  UserCheck, 
  FileText, 
  Shield, 
  Menu,
  X,
  Clock,
  Globe
} from "lucide-react";
import { format, parseISO, isValid } from "date-fns";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Stat Card Component
const StatCard = ({ icon: Icon, label, value, color }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-white rounded-2xl border border-stone-100 shadow-soft p-6"
  >
    <div className="flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-sm text-[#A8A29E]">{label}</p>
        <p className="text-2xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
          {value}
        </p>
      </div>
    </div>
  </motion.div>
);

export const Admin = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        // Fetch both stats and users in parallel
        const [statsResponse, usersResponse] = await Promise.all([
          axios.get(`${API}/admin/stats`, { withCredentials: true }),
          axios.get(`${API}/admin/users`, { withCredentials: true })
        ]);
        
        setStats(statsResponse.data);
        setUsers(usersResponse.data);
      } catch (error) {
        if (error.response?.status === 403) {
          toast.error("Access denied. Admin privileges required.");
          navigate("/dashboard");
        } else if (error.response?.status === 401) {
          toast.error("Please log in to continue.");
          navigate("/");
        } else {
          toast.error("Failed to load admin data");
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchAdminData();
  }, [navigate]);

  const formatDate = (dateString) => {
    if (!dateString) return "Never";
    try {
      const date = parseISO(dateString);
      if (!isValid(date)) return "Never";
      return format(date, "MMM d, yyyy HH:mm");
    } catch {
      return "Never";
    }
  };

  const getRoleBadge = (role) => {
    if (role === "admin") {
      return (
        <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100">
          <Shield className="w-3 h-3 mr-1" />
          Admin
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[#57534E]">
        User
      </Badge>
    );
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
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                <Shield className="w-5 h-5 text-purple-700" />
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                Admin Dashboard
              </h1>
            </div>
            <p className="text-[#57534E] ml-13">
              System-level metrics and user management
            </p>
          </motion.div>

          {/* Stats Cards */}
          {stats && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <StatCard
                icon={Users}
                label="Total Users"
                value={stats.total_users}
                color="bg-[#0F4C3A]"
              />
              <StatCard
                icon={UserCheck}
                label="Active (7 days)"
                value={stats.active_users_7_days}
                color="bg-emerald-500"
              />
              <StatCard
                icon={FileText}
                label="Total Leads"
                value={stats.total_leads}
                color="bg-amber-500"
              />
            </div>
          )}

          {/* Users Table */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl border border-stone-100 shadow-soft overflow-hidden"
          >
            <div className="p-6 border-b border-stone-100">
              <h2 className="text-lg font-semibold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                All Users
              </h2>
              <p className="text-sm text-[#A8A29E]">
                {users.length} registered users
              </p>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-stone-50">
                    <TableHead className="font-semibold text-[#1C1917]">Email</TableHead>
                    <TableHead className="font-semibold text-[#1C1917]">Created At</TableHead>
                    <TableHead className="font-semibold text-[#1C1917]">Last Login</TableHead>
                    <TableHead className="font-semibold text-[#1C1917]">Timezone</TableHead>
                    <TableHead className="font-semibold text-[#1C1917]">Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.user_id} className="hover:bg-stone-50">
                      <TableCell className="font-medium text-[#1C1917]">
                        {user.email}
                      </TableCell>
                      <TableCell className="text-[#57534E]">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#A8A29E]" />
                          {formatDate(user.created_at)}
                        </div>
                      </TableCell>
                      <TableCell className="text-[#57534E]">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#A8A29E]" />
                          {formatDate(user.last_login)}
                        </div>
                      </TableCell>
                      <TableCell className="text-[#57534E]">
                        <div className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-[#A8A29E]" />
                          {user.timezone || "Not set"}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getRoleBadge(user.role)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {users.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-[#A8A29E]">
                        No users found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </motion.div>

          {/* Future Sections Placeholder */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="mt-8 p-6 bg-stone-100 rounded-2xl border border-dashed border-stone-300"
          >
            <h3 className="text-sm font-semibold text-[#57534E] mb-2">Coming Soon</h3>
            <p className="text-sm text-[#A8A29E]">
              Future sections: Stripe subscription data, FIS averages, AI failure tracking, 
              morning brief delivery metrics, and trial vs paid segmentation.
            </p>
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Admin;
