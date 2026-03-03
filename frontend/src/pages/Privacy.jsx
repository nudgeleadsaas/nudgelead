import { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

const Privacy = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="border-b border-stone-100 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <img 
                src="https://customer-assets.emergentagent.com/job_realestate-ai-153/artifacts/s72b3dht_Photoroom_20260203_172516.png" 
                alt="NudgeLead" 
                className="h-10 w-auto object-contain"
              />
            </Link>
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-[#57534E]">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="bg-white rounded-2xl border border-stone-200 p-8 sm:p-12 shadow-sm">
            <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
              Privacy Policy
            </h1>
            <p className="text-[#57534E] mb-8">
              <strong>Effective Date:</strong> March 3, 2026
            </p>

            <div className="prose prose-stone max-w-none">
              <p className="text-[#57534E] leading-relaxed mb-6">
                NudgeLead LLC ("we," "us," or "our") respects your privacy. This Privacy Policy explains how we collect, use, and protect information.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">1. Information We Collect</h2>
              
              <h3 className="text-lg font-medium text-[#1C1917] mt-6 mb-3">Information You Provide</h3>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Account information (name, email address, password)</li>
                <li>Billing information (processed by third-party payment processors)</li>
                <li>Lead data you input (names, email addresses, phone numbers, notes, deal values)</li>
              </ul>

              <h3 className="text-lg font-medium text-[#1C1917] mt-6 mb-3">Automatically Collected Information</h3>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>IP address</li>
                <li>Device and browser information</li>
                <li>Log data</li>
                <li>Usage analytics</li>
                <li>Cookies and similar technologies</li>
              </ul>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">2. How We Use Information</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We use information to:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>Provide and operate the Service</li>
                <li>Generate AI suggestions</li>
                <li>Send reminder emails to the account holder</li>
                <li>Improve functionality and performance</li>
                <li>Prevent fraud and abuse</li>
                <li>Comply with legal obligations</li>
              </ul>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">3. Lead Data</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You are responsible for ensuring you have lawful rights to collect, store, and process personal data about your leads.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>Stores lead data solely as instructed by you.</li>
                <li>Does not send communications to your leads.</li>
                <li>Does not sell your lead data.</li>
              </ul>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">4. Data Retention</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We retain data:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>While your account is active, and</li>
                <li>For a reasonable period afterward for backup, legal, or operational purposes.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                You may request deletion of your account and associated data by contacting <a href="mailto:hello@nudgelead.com" className="text-[#0F4C3A] hover:underline">hello@nudgelead.com</a>, subject to legal retention requirements.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">5. Data Sharing</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We do not sell personal information.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We may share information with:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>Hosting providers</li>
                <li>Analytics providers</li>
                <li>Payment processors</li>
                <li>Legal authorities if required by law</li>
                <li>Successors in the event of a merger, acquisition, or asset sale</li>
              </ul>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">6. Security</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We implement reasonable administrative, technical, and physical safeguards to protect data. However, no system is completely secure.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">7. Your Rights</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You may:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Access or update your account information.</li>
                <li>Request deletion of your account.</li>
                <li>Opt out of non-essential communications.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                Contact us at <a href="mailto:hello@nudgelead.com" className="text-[#0F4C3A] hover:underline">hello@nudgelead.com</a>.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">8. Changes to This Policy</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We may update this Privacy Policy periodically. Continued use of the Service after updates constitutes acceptance of the revised Policy.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">Contact Information</h2>
              <div className="bg-stone-50 rounded-xl p-6 mb-6">
                <p className="text-[#1C1917] font-medium">NudgeLead LLC</p>
                <p className="text-[#57534E]">10381 E 142nd Ave.</p>
                <p className="text-[#57534E]">Brighton, CO 80602</p>
                <p className="text-[#57534E]">Email: <a href="mailto:hello@nudgelead.com" className="text-[#0F4C3A] hover:underline">hello@nudgelead.com</a></p>
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-100 py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-[#A8A29E]">© 2026 NudgeLead LLC. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/privacy" className="text-sm text-[#57534E] hover:text-[#1C1917]">Privacy Policy</Link>
            <Link to="/terms" className="text-sm text-[#57534E] hover:text-[#1C1917]">Terms of Service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Privacy;
