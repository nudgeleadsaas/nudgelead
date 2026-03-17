import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { 
  FileText, 
  Plus, 
  Edit2, 
  Trash2, 
  Menu, 
  X, 
  Mail, 
  MessageSquare,
  Copy,
  Check,
  Sparkles,
  BarChart3,
  TrendingUp,
  Award
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CATEGORIES = [
  { value: "intro", label: "Initial Introduction", color: "bg-blue-100 text-blue-700" },
  { value: "check-in", label: "Check-In", color: "bg-green-100 text-green-700" },
  { value: "market-update", label: "Market Update", color: "bg-purple-100 text-purple-700" },
  { value: "price-reduction", label: "Price Reduction", color: "bg-orange-100 text-orange-700" },
  { value: "just-listed", label: "Just Listed", color: "bg-pink-100 text-pink-700" },
  { value: "custom", label: "Custom", color: "bg-stone-100 text-stone-700" },
];

export const Templates = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(location.state?.user || null);
  const [templates, setTemplates] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTone, setFilterTone] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    category: "custom",
    subject: "",
    body: "",
    tone: "email"
  });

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

  // Fetch templates
  const fetchTemplates = async () => {
    try {
      const response = await axios.get(`${API}/templates`, { withCredentials: true });
      setTemplates(response.data);
    } catch (error) {
      toast.error("Failed to load templates");
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch analytics
  const fetchAnalytics = async () => {
    try {
      const response = await axios.get(`${API}/templates/analytics/summary`, { withCredentials: true });
      setAnalytics(response.data);
    } catch (error) {
      console.error("Failed to load analytics");
    }
  };

  useEffect(() => {
    if (user) {
      fetchTemplates();
      fetchAnalytics();
    }
  }, [user]);

  // Filter templates
  const filteredTemplates = templates.filter(t => {
    if (filterTone !== "all" && t.tone !== filterTone) return false;
    if (filterCategory !== "all" && t.category !== filterCategory) return false;
    return true;
  });

  const handleOpenModal = (template = null) => {
    if (template) {
      setEditingTemplate(template);
      setFormData({
        name: template.name,
        category: template.category,
        subject: template.subject,
        body: template.body,
        tone: template.tone
      });
    } else {
      setEditingTemplate(null);
      setFormData({
        name: "",
        category: "custom",
        subject: "",
        body: "",
        tone: "email"
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.body) {
      toast.error("Name and body are required");
      return;
    }

    try {
      if (editingTemplate) {
        await axios.put(`${API}/templates/${editingTemplate.template_id}`, formData, { 
          withCredentials: true 
        });
        toast.success("Template updated");
      } else {
        await axios.post(`${API}/templates`, formData, { 
          withCredentials: true 
        });
        toast.success("Template created");
      }
      setIsModalOpen(false);
      fetchTemplates();
    } catch (error) {
      toast.error("Failed to save template");
    }
  };

  const handleDelete = async (templateId) => {
    try {
      await axios.delete(`${API}/templates/${templateId}`, { withCredentials: true });
      toast.success("Template deleted");
      fetchTemplates();
    } catch (error) {
      toast.error("Failed to delete template");
    }
  };

  const handleCopy = async (template) => {
    try {
      const text = template.subject 
        ? `Subject: ${template.subject}\n\n${template.body}`
        : template.body;
      await navigator.clipboard.writeText(text);
      setCopiedId(template.template_id);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      toast.error("Failed to copy");
    }
  };

  const getCategoryInfo = (category) => {
    return CATEGORIES.find(c => c.value === category) || CATEGORIES[CATEGORIES.length - 1];
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9]">
        <div className="animate-pulse text-[#0F4C3A] font-semibold">Loading templates...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex" data-testid="templates-page">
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
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <FileText className="w-8 h-8 text-[#0F4C3A]" />
                <h1 className="text-3xl font-bold text-[#1C1917]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Email Templates
                </h1>
              </div>
              <Button
                onClick={() => handleOpenModal()}
                className="h-11 px-6 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30] text-white font-semibold"
                data-testid="create-template-btn"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Template
              </Button>
            </div>
            <p className="text-[#57534E]">Pre-built follow-up messages you can customize and reuse</p>
          </motion.div>

          {/* Analytics Cards */}
          {analytics && analytics.total_uses > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6"
            >
              <div className="bg-white rounded-xl p-4 border border-stone-100 shadow-soft">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#E8F3F1] flex items-center justify-center">
                    <BarChart3 className="w-5 h-5 text-[#0F4C3A]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-[#1C1917]">{analytics.total_uses}</p>
                    <p className="text-xs text-[#A8A29E]">Total Uses</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 border border-stone-100 shadow-soft">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-[#1C1917]">{analytics.total_templates}</p>
                    <p className="text-xs text-[#A8A29E]">Templates</p>
                  </div>
                </div>
              </div>
              {analytics.top_templates?.[0] && (
                <div className="bg-white rounded-xl p-4 border border-stone-100 shadow-soft col-span-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
                      <Award className="w-5 h-5 text-amber-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#1C1917] truncate">
                        {analytics.top_templates[0].template_name}
                      </p>
                      <p className="text-xs text-[#A8A29E]">
                        Most used ({analytics.top_templates[0].use_count} times)
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* Filters */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex flex-wrap gap-4 mb-6"
          >
            <Select value={filterTone} onValueChange={setFilterTone}>
              <SelectTrigger className="w-[150px] h-10 rounded-xl bg-white border-stone-200">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="email">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4" /> Email
                  </div>
                </SelectItem>
                <SelectItem value="sms">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" /> SMS
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-[180px] h-10 rounded-xl bg-white border-stone-200">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">All Categories</SelectItem>
                {CATEGORIES.map(cat => (
                  <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </motion.div>

          {/* Templates Grid */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="grid md:grid-cols-2 gap-4"
          >
            {filteredTemplates.map((template, index) => {
              const catInfo = getCategoryInfo(template.category);
              return (
                <motion.div
                  key={template.template_id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-white rounded-xl border border-stone-100 shadow-soft p-5 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {template.tone === "email" ? (
                        <Mail className="w-4 h-4 text-[#A8A29E]" />
                      ) : (
                        <MessageSquare className="w-4 h-4 text-[#A8A29E]" />
                      )}
                      <h3 className="font-semibold text-[#1C1917]">{template.name}</h3>
                      {template.is_default && (
                        <Badge variant="secondary" className="text-xs bg-[#E8F3F1] text-[#0F4C3A]">
                          Default
                        </Badge>
                      )}
                    </div>
                    <Badge className={`${catInfo.color} text-xs`}>
                      {catInfo.label}
                    </Badge>
                  </div>

                  {template.subject && (
                    <p className="text-sm font-medium text-[#57534E] mb-2">
                      Subject: {template.subject}
                    </p>
                  )}

                  <p className="text-sm text-[#A8A29E] line-clamp-3 mb-3">
                    {template.body}
                  </p>

                  {/* Use count */}
                  {template.use_count > 0 && (
                    <div className="flex items-center gap-1 text-xs text-[#A8A29E] mb-3">
                      <TrendingUp className="w-3 h-3" />
                      Used {template.use_count} time{template.use_count !== 1 ? 's' : ''}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(template)}
                      className="rounded-lg"
                      data-testid={`copy-template-${template.template_id}`}
                    >
                      {copiedId === template.template_id ? (
                        <><Check className="w-3 h-3 mr-1" /> Copied</>
                      ) : (
                        <><Copy className="w-3 h-3 mr-1" /> Copy</>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenModal(template)}
                      className="rounded-lg"
                      data-testid={`edit-template-${template.template_id}`}
                    >
                      <Edit2 className="w-3 h-3 mr-1" /> Edit
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-lg text-red-600 border-red-200 hover:bg-red-50"
                          data-testid={`delete-template-${template.template_id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="rounded-2xl">
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Template</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete "{template.name}"? This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDelete(template.template_id)}
                            className="rounded-xl bg-red-600 hover:bg-red-700"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>

          {filteredTemplates.length === 0 && (
            <div className="bg-white rounded-2xl p-12 border border-stone-100 shadow-soft text-center">
              <FileText className="w-12 h-12 mx-auto mb-4 text-[#A8A29E]" />
              <h3 className="text-lg font-semibold text-[#1C1917] mb-2">No templates found</h3>
              <p className="text-[#57534E] mb-4">
                {templates.length === 0 
                  ? "Create your first template to get started"
                  : "Try adjusting your filters"
                }
              </p>
              <Button
                onClick={() => handleOpenModal()}
                className="h-11 px-6 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30]"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Template
              </Button>
            </div>
          )}

          {/* Variable Help */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-8 p-4 bg-[#E8F3F1] rounded-xl"
          >
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#0F4C3A] mt-0.5" />
              <div>
                <p className="font-medium text-[#0F4C3A] mb-1">Template Variables</p>
                <p className="text-sm text-[#57534E]">
                  Use <code className="bg-white px-1 rounded">{"{{lead_name}}"}</code> for the lead's first name and{" "}
                  <code className="bg-white px-1 rounded">{"{{agent_name}}"}</code> for your name. 
                  These will be replaced automatically when you apply a template.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Create/Edit Template Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[600px] rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold" style={{ fontFamily: 'Manrope, sans-serif' }}>
              {editingTemplate ? "Edit Template" : "Create Template"}
            </DialogTitle>
            <DialogDescription>
              {editingTemplate ? "Update your template" : "Create a reusable message template"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Name */}
            <div className="space-y-2">
              <Label>Template Name *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Friendly Check-In"
                className="h-11 rounded-xl bg-stone-50 border-stone-200"
                data-testid="template-name-input"
              />
            </div>

            {/* Category & Tone */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(v) => setFormData(prev => ({ ...prev, category: v }))}
                >
                  <SelectTrigger className="h-11 rounded-xl bg-stone-50 border-stone-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {CATEGORIES.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select 
                  value={formData.tone} 
                  onValueChange={(v) => setFormData(prev => ({ ...prev, tone: v }))}
                >
                  <SelectTrigger className="h-11 rounded-xl bg-stone-50 border-stone-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="email">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4" /> Email
                      </div>
                    </SelectItem>
                    <SelectItem value="sms">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4" /> SMS
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Subject (only for email) */}
            {formData.tone === "email" && (
              <div className="space-y-2">
                <Label>Subject Line</Label>
                <Input
                  value={formData.subject}
                  onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                  placeholder="e.g., Quick check-in, {{lead_name}}"
                  className="h-11 rounded-xl bg-stone-50 border-stone-200"
                  data-testid="template-subject-input"
                />
              </div>
            )}

            {/* Body */}
            <div className="space-y-2">
              <Label>Message Body *</Label>
              <Textarea
                value={formData.body}
                onChange={(e) => setFormData(prev => ({ ...prev, body: e.target.value }))}
                placeholder="Hi {{lead_name}},&#10;&#10;[Your message here]&#10;&#10;{{agent_name}}"
                className="min-h-[200px] rounded-xl bg-stone-50 border-stone-200 resize-none"
                data-testid="template-body-input"
              />
              <p className="text-xs text-[#A8A29E]">
                Use {"{{lead_name}}"} and {"{{agent_name}}"} as placeholders
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 h-11 rounded-xl"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                className="flex-1 h-11 rounded-xl bg-[#0F4C3A] hover:bg-[#0d3f30]"
                data-testid="save-template-btn"
              >
                {editingTemplate ? "Update Template" : "Create Template"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Templates;
