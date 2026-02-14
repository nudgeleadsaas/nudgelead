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
              <strong>Last Updated:</strong> February 14, 2026
            </p>

            <div className="prose prose-stone max-w-none">
              <p className="text-[#57534E] leading-relaxed mb-6">
                NudgeLead ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website and services at <a href="https://nudgelead.com" className="text-[#0F4C3A] hover:underline">https://nudgelead.com</a>.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">1. Information We Collect</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We collect information that you provide directly to us, as well as information collected automatically when you use our services:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li><strong>Account Information:</strong> Name, email address, and password when you create an account</li>
                <li><strong>Google Account Information:</strong> Basic profile information (name, email, profile picture) if you sign in via Google OAuth</li>
                <li><strong>Lead/Contact Data:</strong> Names, email addresses, phone numbers, and notes you enter about your leads and customers</li>
                <li><strong>Usage Data:</strong> Information about how you interact with our platform, including features used and actions taken</li>
                <li><strong>Billing Information:</strong> Payment details are processed securely via Stripe. We do not store your full credit card number on our servers</li>
                <li><strong>Device Information:</strong> Browser type, IP address, and device identifiers</li>
              </ul>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">2. How We Use Your Information</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We use the information we collect to:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>Provide, operate, and maintain our AI-powered follow-up reminder and message suggestion services</li>
                <li>Generate personalized follow-up suggestions based on your lead data</li>
                <li>Send you reminders, notifications, and daily follow-up summaries via email</li>
                <li>Process your subscription and manage billing through Stripe</li>
                <li>Improve and optimize our platform and user experience</li>
                <li>Communicate with you about service updates, security alerts, and support</li>
                <li>Comply with legal obligations and protect our rights</li>
              </ul>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">3. Third-Party Services</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We use trusted third-party services to operate our platform. These providers only process data necessary to provide their specific services:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li><strong>Stripe:</strong> Secure payment processing for subscriptions. Stripe's privacy policy governs their handling of payment data.</li>
                <li><strong>Google OAuth:</strong> Authentication services for secure sign-in. Google's privacy policy applies to data they collect.</li>
                <li><strong>Resend:</strong> Email delivery services for sending follow-up reminders and notifications.</li>
                <li><strong>Emergent:</strong> Cloud hosting and infrastructure services.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We do not sell, rent, or share your personal information with third parties for their marketing purposes.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">4. Data Security</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We implement industry-standard security measures to protect your information, including encrypted connections (HTTPS/TLS), secure authentication protocols, and access controls. While we strive to protect your data, no method of transmission over the Internet is 100% secure. We encourage you to use strong passwords and protect your account credentials.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">5. Data Retention</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We retain your personal information for as long as your account is active or as needed to provide you services. If you request account deletion, we will delete your personal data within 30 days, except where we are required to retain certain information for legal, accounting, or regulatory purposes.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">6. Your Rights</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You have the following rights regarding your personal information:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li><strong>Access:</strong> Request a copy of the personal data we hold about you</li>
                <li><strong>Correction:</strong> Request correction of inaccurate or incomplete data</li>
                <li><strong>Deletion:</strong> Request deletion of your personal data and account</li>
                <li><strong>Data Portability:</strong> Request an export of your lead data</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                To exercise any of these rights, please contact us at <a href="mailto:support@nudgelead.com" className="text-[#0F4C3A] hover:underline">support@nudgelead.com</a>.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">7. Children's Privacy</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                NudgeLead is not intended for users under 18 years of age. We do not knowingly collect personal information from children under 18. If we learn that we have collected personal information from a child under 18, we will take steps to delete such information promptly.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">8. Changes to This Policy</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We may update this Privacy Policy from time to time to reflect changes in our practices or for legal, operational, or regulatory reasons. We will notify you of any material changes by updating the "Last Updated" date at the top of this policy. We encourage you to review this policy periodically.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">9. Contact Us</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                If you have any questions about this Privacy Policy or our data practices, please contact us at:
              </p>
              <div className="bg-stone-50 rounded-xl p-6 mb-6">
                <p className="text-[#1C1917] font-medium">NudgeLead</p>
                <p className="text-[#57534E]">Email: <a href="mailto:support@nudgelead.com" className="text-[#0F4C3A] hover:underline">support@nudgelead.com</a></p>
                <p className="text-[#57534E]">Website: <a href="https://nudgelead.com" className="text-[#0F4C3A] hover:underline">https://nudgelead.com</a></p>
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-100 py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-[#A8A29E]">© 2026 NudgeLead. All rights reserved.</p>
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
