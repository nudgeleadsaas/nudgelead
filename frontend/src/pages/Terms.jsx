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
            <p className="text-[#57534E] mb-4">
              <strong>Effective Date:</strong> March 3, 2026
            </p>
            <p className="text-[#57534E] mb-4">
              <strong>Company:</strong> NudgeLead LLC ("NudgeLead," "we," "us," or "our")
            </p>
            <p className="text-[#57534E] mb-8">
              <strong>Governing Law:</strong> State of Colorado, United States
            </p>

            <div className="prose prose-stone max-w-none">
              <p className="text-[#57534E] leading-relaxed mb-6">
                These Terms of Service ("Terms") govern your access to and use of the NudgeLead website, software, and related services (collectively, the "Service"). By creating an account or using the Service, you agree to these Terms.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-6 font-semibold">
                If you do not agree, do not use the Service.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">1. Description of Service</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead is an AI-powered follow-up intelligence tool. The Service:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Stores user-created lead data (such as names, email addresses, phone numbers, notes, and deal values).</li>
                <li>Generates AI-suggested follow-up message drafts (email and SMS copy).</li>
                <li>Suggests follow-up timing.</li>
                <li>Sends reminder emails to the account holder only.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Does not send emails or SMS messages to your leads.</li>
                <li>Does not automate outreach.</li>
                <li>Does not act as an email service provider or telecommunications provider.</li>
                <li>Is not a CRM of record and should not be relied upon as your sole system of record.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                You are solely responsible for sending any communications using your own systems.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">2. Eligibility</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                You must be at least 18 years old and legally able to enter into contracts to use the Service. The Service is intended for U.S.-based users only.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">3. Account Registration and Security</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You agree to:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Provide accurate and complete information.</li>
                <li>Maintain the confidentiality of your login credentials.</li>
                <li>Promptly notify us of any unauthorized access.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                You are responsible for all activity under your account.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">4. User Data and Content</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You retain ownership of all data you upload ("User Data").
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You grant NudgeLead a limited, non-exclusive license to store, process, and analyze User Data solely to provide and improve the Service.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You represent and warrant that:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>You have the legal right to upload and process User Data.</li>
                <li>Your use of the Service does not violate any law or third-party rights.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We may remove content that violates these Terms.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">5. AI-Generated Content</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                The Service generates AI-suggested content based on user inputs.
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>AI outputs may be inaccurate, incomplete, misleading, or inappropriate.</li>
                <li>AI-generated content is provided for informational purposes only.</li>
                <li>You must independently review, edit, and approve all content before sending it to any third party.</li>
                <li>NudgeLead does not guarantee results from AI-generated content.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                You are solely responsible for any communications you send.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">6. User Responsibility for Legal Compliance</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You are solely responsible for complying with all applicable laws and regulations relating to communications and marketing, including but not limited to:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>The CAN-SPAM Act</li>
                <li>The Telephone Consumer Protection Act (TCPA)</li>
                <li>Colorado consumer protection and telemarketing laws</li>
                <li>State and federal data privacy laws</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                NudgeLead does not send messages to third parties and does not monitor your communications. You assume full legal responsibility for your outreach activities.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">7. Payments and Subscriptions</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                If the Service is offered on a paid basis:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Fees are billed in advance.</li>
                <li>Payments are non-refundable except as required by law.</li>
                <li>We may change pricing with reasonable notice.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                Failure to pay may result in suspension or termination of your account.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">8. Modifications to the Service or Terms</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We may modify, suspend, or discontinue the Service at any time.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We may update these Terms from time to time. Continued use of the Service after updates constitutes acceptance of the revised Terms.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">9. Termination</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You may cancel your account at any time.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We may suspend or terminate your access if:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>You violate these Terms,</li>
                <li>You misuse the Service, or</li>
                <li>We are required to do so by law.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                Upon termination, your access will cease, and we may delete your data in accordance with our data retention practices.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">10. No Professional Advice</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                The Service provides AI-generated suggestions only. It does not provide legal, marketing, financial, compliance, or professional advice. You should consult qualified professionals before relying on any suggestions.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">11. Indemnification</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You agree to indemnify, defend, and hold harmless NudgeLead LLC, its members, officers, employees, contractors, and affiliates from any claims, damages, liabilities, losses, costs, and expenses (including reasonable attorneys' fees) arising out of or relating to:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>Your misuse of the Service,</li>
                <li>Your communications with third parties,</li>
                <li>Your violation of applicable law,</li>
                <li>Your breach of these Terms.</li>
              </ul>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">12. Disclaimer of Warranties</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                The Service is provided "AS IS" and "AS AVAILABLE."
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                To the fullest extent permitted by law, we disclaim all warranties, express or implied, including:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Merchantability,</li>
                <li>Fitness for a particular purpose,</li>
                <li>Non-infringement,</li>
                <li>Accuracy or reliability of AI outputs.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                We do not guarantee uninterrupted or error-free operation.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">13. Limitation of Liability</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                To the maximum extent permitted by law:
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead LLC's total aggregate liability for any claim arising out of or relating to the Service shall not exceed the total fees you paid to NudgeLead in the twelve (12) months preceding the event giving rise to the claim.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                We are not liable for:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-6">
                <li>Indirect,</li>
                <li>Incidental,</li>
                <li>Consequential,</li>
                <li>Special, or</li>
                <li>Punitive damages,</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                including lost profits, lost business opportunities, regulatory penalties, or reputational harm.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">14. Arbitration and Class Action Waiver</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                Any dispute arising out of or relating to these Terms or the Service shall be resolved by binding arbitration administered by the American Arbitration Association under its applicable rules.
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Arbitration shall take place in Colorado.</li>
                <li>You waive the right to a jury trial.</li>
                <li>You waive the right to participate in any class action, class arbitration, or representative proceeding.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                All claims must be brought individually.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">15. Governing Law</h2>
              <p className="text-[#57534E] leading-relaxed mb-6">
                These Terms are governed by the laws of the State of Colorado, without regard to conflict of law principles.
              </p>

              <hr className="my-8 border-stone-200" />

              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">16. Contact Information</h2>
              <div className="bg-stone-50 rounded-xl p-6 mb-8">
                <p className="text-[#1C1917] font-medium">NudgeLead LLC</p>
                <p className="text-[#57534E]">10381 E 142nd Ave.</p>
                <p className="text-[#57534E]">Brighton, CO 80602</p>
                <p className="text-[#57534E]">Email: <a href="mailto:hello@nudgelead.com" className="text-[#0F4C3A] hover:underline">hello@nudgelead.com</a></p>
              </div>

              <hr className="my-8 border-stone-200" />

              {/* AI Output Disclaimer */}
              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">AI OUTPUT DISCLAIMER</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                The NudgeLead Service generates AI-suggested content based on user inputs.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                AI-generated outputs:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>May be inaccurate or incomplete.</li>
                <li>May contain errors.</li>
                <li>May not comply with applicable laws.</li>
                <li>May not be appropriate for your specific situation.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You must independently review, edit, and approve all AI-generated content before sending it to any third party.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>Does not guarantee accuracy.</li>
                <li>Does not guarantee legal compliance.</li>
                <li>Does not guarantee deliverability.</li>
                <li>Does not guarantee business results.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-4">
                The Service does not provide legal, marketing, compliance, or professional advice.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-6">
                You assume full responsibility for any communications you send using AI-generated suggestions.
              </p>

              <hr className="my-8 border-stone-200" />

              {/* Limitation of Liability Standalone */}
              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">LIMITATION OF LIABILITY</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                To the fullest extent permitted by law, NudgeLead LLC's aggregate liability arising out of or relating to the Service shall not exceed the total amount of fees paid by you to NudgeLead in the twelve (12) months preceding the claim.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead LLC shall not be liable for indirect, incidental, special, consequential, or punitive damages, including lost profits, regulatory penalties, business interruption, or reputational harm.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-6">
                The Service is provided "AS IS" without warranties of any kind.
              </p>

              <hr className="my-8 border-stone-200" />

              {/* User Responsibility Standalone */}
              <h2 className="text-xl font-semibold text-[#1C1917] mt-8 mb-4">USER RESPONSIBILITY FOR LEGAL COMPLIANCE</h2>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You are solely responsible for ensuring that your communications and business practices comply with all applicable federal, state, and local laws, including but not limited to:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>The CAN-SPAM Act</li>
                <li>The Telephone Consumer Protection Act (TCPA)</li>
                <li>Colorado telemarketing and consumer protection laws</li>
                <li>Applicable data privacy laws</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-4">
                NudgeLead LLC does not send messages to third parties and does not monitor your communications.
              </p>
              <p className="text-[#57534E] leading-relaxed mb-4">
                You acknowledge that:
              </p>
              <ul className="list-disc pl-6 text-[#57534E] space-y-2 mb-4">
                <li>The Service only generates suggested content.</li>
                <li>You manually send any communications using your own systems.</li>
                <li>You are fully responsible for legal compliance related to outreach activities.</li>
              </ul>
              <p className="text-[#57534E] leading-relaxed mb-6">
                NudgeLead LLC assumes no responsibility for your use of AI-generated content or your communications with third parties.
              </p>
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

export default Terms;
