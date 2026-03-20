import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Bell, LayoutDashboard, Users, LogOut, ChevronDown, Plus, Settings, FileText, Shield, BarChart3 } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Sidebar = ({ user, onAddLead }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
      toast.success("Logged out successfully");
      navigate("/", { replace: true });
    } catch (error) {
      // Still navigate even if logout fails
      navigate("/", { replace: true });
    }
  };

  const navItems = [
    { 
      path: "/app/dashboard", 
      label: "Today's Nudges", 
      icon: Bell,
      description: "Follow-ups due today"
    },
    { 
      path: "/app/leads", 
      label: "All Leads", 
      icon: Users,
      description: "Manage your contacts"
    },
    { 
      path: "/app/templates", 
      label: "Templates", 
      icon: FileText,
      description: "Email & SMS templates"
    },
    { 
      path: "/app/settings", 
      label: "Settings", 
      icon: Settings,
      description: "Profile & email setup"
    },
  ];

  // Admin nav item - only shown to admins
  const adminNavItem = {
    path: "/app/admin",
    label: "Admin",
    icon: Shield,
    description: "System management"
  };

  // Analytics nav item - only shown to admins
  const analyticsNavItem = {
    path: "/app/analytics",
    label: "Analytics",
    icon: BarChart3,
    description: "Traffic & conversions"
  };

  // Check if user is admin
  const isAdmin = user?.role === "admin";

  const getInitials = (name) => {
    if (!name) return "U";
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  return (
    <aside className="w-72 h-screen bg-white border-r border-stone-100 flex flex-col" data-testid="sidebar">
      {/* Logo */}
      <div className="px-4 py-1 border-b border-stone-100">
        <img 
          src="https://customer-assets.emergentagent.com/job_realestate-ai-153/artifacts/s72b3dht_Photoroom_20260203_172516.png" 
          alt="NudgeLead" 
          className="h-48 w-auto object-contain"
        />
      </div>

      {/* Add Lead Button */}
      <div className="px-4 pt-6 pb-2">
        <Button 
          onClick={onAddLead}
          className="w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold btn-press"
          data-testid="add-lead-btn"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add New Lead
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-4 space-y-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          
          return (
            <motion.button
              key={item.path}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 ${
                isActive 
                  ? "bg-[#E8F3F1] text-[#0F4C3A]" 
                  : "text-[#57534E] hover:bg-stone-50"
              }`}
              data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <Icon className={`w-5 h-5 ${isActive ? "text-[#0F4C3A]" : "text-[#A8A29E]"}`} />
              <div>
                <div className={`font-medium ${isActive ? "text-[#0F4C3A]" : "text-[#1C1917]"}`}>
                  {item.label}
                </div>
                <div className="text-xs text-[#A8A29E]">{item.description}</div>
              </div>
            </motion.button>
          );
        })}
        
        {/* Admin Link - Only shown to admin users */}
        {isAdmin && (
          <>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate(analyticsNavItem.path)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 ${
                location.pathname === analyticsNavItem.path
                  ? "bg-[#E8F3F1] text-[#0F4C3A]" 
                  : "text-[#57534E] hover:bg-stone-50"
              }`}
              data-testid="nav-analytics"
            >
              <BarChart3 className={`w-5 h-5 ${location.pathname === analyticsNavItem.path ? "text-[#0F4C3A]" : "text-[#A8A29E]"}`} />
              <div>
                <div className={`font-medium ${location.pathname === analyticsNavItem.path ? "text-[#0F4C3A]" : "text-[#1C1917]"}`}>
                  {analyticsNavItem.label}
                </div>
                <div className="text-xs text-[#A8A29E]">{analyticsNavItem.description}</div>
              </div>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate(adminNavItem.path)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 ${
                location.pathname === adminNavItem.path
                  ? "bg-purple-100 text-purple-700" 
                  : "text-[#57534E] hover:bg-purple-50"
              }`}
              data-testid="nav-admin"
            >
              <Shield className={`w-5 h-5 ${location.pathname === adminNavItem.path ? "text-purple-700" : "text-purple-400"}`} />
              <div>
                <div className={`font-medium ${location.pathname === adminNavItem.path ? "text-purple-700" : "text-[#1C1917]"}`}>
                  {adminNavItem.label}
                </div>
                <div className="text-xs text-[#A8A29E]">{adminNavItem.description}</div>
              </div>
            </motion.button>
          </>
        )}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-stone-100">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button 
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-stone-50 transition-colors"
              data-testid="user-menu-trigger"
            >
              <Avatar className="w-10 h-10">
                <AvatarImage src={user?.picture} alt={user?.name} />
                <AvatarFallback className="bg-[#E8F3F1] text-[#0F4C3A] font-semibold">
                  {getInitials(user?.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left">
                <div className="font-medium text-[#1C1917] truncate">{user?.name || "User"}</div>
                <div className="text-xs text-[#A8A29E] truncate">{user?.email}</div>
              </div>
              <ChevronDown className="w-4 h-4 text-[#A8A29E]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl">
            <div className="px-3 py-2">
              <p className="text-sm font-medium">{user?.name}</p>
              <p className="text-xs text-[#A8A29E]">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={handleLogout}
              className="text-red-600 cursor-pointer"
              data-testid="logout-btn"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
};

export default Sidebar;
