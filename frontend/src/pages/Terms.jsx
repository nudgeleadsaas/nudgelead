import { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

const Terms = () => {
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
              Terms of Service
            </h1>
            <p className="text-[#57534E] mb-8">
              <strong>Last Updated:</strong> February 14, 2026
            </p>

            <div className="prose prose-stone max-w-none">
              <p className="text-[#57534E] leading-relaxed mb-6">
                Welcome to NudgeLead. These Terms of Service ("Terms") govern your access to and use of the NudgeLead website, platform, and services (collectively, the "Service") operated by NudgeLead ("we," "our," or "us"). By accessing or using our Service, you agree to be bound by these Terms.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">1. Acceptance of Terms</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                By creating an account, accessing, or using NudgeLead, you acknowledge that you have read, understood, and agree to be bound by these Terms and our Privacy Policy. If you do not agree to these Terms, you may not use the Service. We reserve the right to update these Terms at any time, and your continued use of the Service constitutes acceptance of any changes.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">2. Description of Service</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                NudgeLead is an AI-powered follow-up reminder and message suggestion software designed for business professionals, sales professionals, service providers, and entrepreneurs. Our Service helps you organize your leads, receive follow-up reminders, and generate AI-powered message suggestions to improve your communication efficiency. We do not send messages on your behalf; all communications are initiated and sent by you.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">3. User Accounts</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                To use NudgeLead, you must create an account. You may register using:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Email and password</li>
                <li>Google OAuth authentication</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You agree to provide accurate, current, and complete information during registration and to update such information as necessary. You must notify us immediately of any unauthorized use of your account.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">4. Subscription and Billing</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead offers a subscription-based service with the following terms:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li><strong>Pricing:</strong> $29 per month (or as otherwise listed on our website at the time of purchase)</li>
                <li><strong>Free Trial:</strong> We offer a 14-day free trial. Your card will not be charged until the trial period ends.</li>
                <li><strong>Automatic Renewal:</strong> Subscriptions automatically renew each billing cycle unless canceled</li>
                <li><strong>Cancellation:</strong> You may cancel your subscription at any time. Cancellation takes effect at the end of the current billing period.</li>
                <li><strong>Refunds:</strong> We do not provide partial refunds for unused portions of a billing period, except where required by applicable law</li>
                <li><strong>Payment Processing:</strong> All payments are processed securely through Stripe. By subscribing, you agree to Stripe's terms of service.</li>
              </ul>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">5. Acceptable Use</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You agree not to use NudgeLead to:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>Engage in any illegal activity or violate any applicable laws or regulations</li>
                <li>Send unsolicited bulk messages (spam) or communications that violate anti-spam laws (e.g., CAN-SPAM, GDPR)</li>
                <li>Harass, threaten, or harm other individuals</li>
                <li>Violate the privacy rights of others or collect personal information without consent</li>
                <li>Upload malicious code, viruses, or any harmful software</li>
                <li>Attempt to reverse engineer, decompile, or disassemble any part of the Service</li>
                <li>Interfere with or disrupt the integrity or performance of the Service</li>
                <li>Circumvent any security measures or access controls</li>
                <li>Use the Service for any purpose that competes with NudgeLead</li>
              </ul>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">6. AI-Generated Content Disclaimer</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                NudgeLead uses artificial intelligence to generate follow-up message suggestions. These AI-generated suggestions are provided as recommendations only and are intended to assist you in your communications. <strong>You are solely responsible for reviewing, editing, and approving any messages before sending them.</strong> We do not guarantee the accuracy, appropriateness, or effectiveness of AI-generated content. NudgeLead is not liable for any consequences arising from your use of AI-generated suggestions.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">7. Intellectual Property</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                <strong>Our Property:</strong> The NudgeLead name, logo, website, software, and all related intellectual property are owned by NudgeLead. You may not copy, modify, distribute, or create derivative works based on our intellectual property without our express written consent.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-6">
                <strong>Your Data:</strong> You retain full ownership of all lead data, contact information, notes, and other content you enter into NudgeLead. We do not claim ownership of your data. By using our Service, you grant us a limited license to process your data solely for the purpose of providing the Service.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">8. No Guarantee of Results</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                While NudgeLead is designed to help you improve your follow-up processes and communication, we do not guarantee any specific business outcomes, increased sales, revenue, or conversion rates. Your results depend on many factors beyond our control, including your industry, leads, and how you use the Service.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">9. Limitation of Liability</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, NUDGELEAD AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AND AGENTS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, REVENUE, DATA, OR BUSINESS OPPORTUNITIES ARISING OUT OF OR RELATED TO YOUR USE OF THE SERVICE. OUR TOTAL LIABILITY FOR ANY CLAIMS ARISING FROM THESE TERMS OR YOUR USE OF THE SERVICE SHALL NOT EXCEED THE AMOUNT YOU PAID TO US IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">10. Disclaimer of Warranties</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, ERROR-FREE, OR COMPLETELY SECURE.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">11. Termination</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We reserve the right to suspend or terminate your account and access to the Service at any time, with or without notice, for any reason, including but not limited to violation of these Terms. Upon termination, your right to use the Service will immediately cease. You may also delete your account at any time by contacting us.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">12. Governing Law</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                These Terms shall be governed by and construed in accordance with the laws of the United States, without regard to its conflict of law provisions. Any disputes arising from these Terms or your use of the Service shall be resolved in the courts located within the United States.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">13. Severability</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                If any provision of these Terms is found to be unenforceable or invalid, that provision shall be limited or eliminated to the minimum extent necessary, and the remaining provisions shall remain in full force and effect.
              </p>

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">14. Contact Us</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                If you have any questions about these Terms of Service, please contact us at:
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

export default Terms;
