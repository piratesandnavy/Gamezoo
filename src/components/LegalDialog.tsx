import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";

function TermsOfService() {
  return (
    <div className="space-y-4 text-sm text-muted-foreground pr-4">
      <p className="text-xs text-muted-foreground/70">Effective Date: March 13, 2026</p>
      <p>Welcome to GameZoo Central. These Terms of Service ("Terms") govern your access to and use of the GameZoo Central platform, including all games, features, content, and subscription services (collectively, the "Service") operated by GameZoo Central Inc. ("GameZoo," "we," "us," or "our"). By accessing or using our Service, you agree to be bound by these Terms. If you do not agree, please do not use the Service.</p>

      <h3 className="text-foreground font-semibold">1. Acceptance of Terms</h3>
      <p>By creating an account, accessing the Service, or clicking "I Agree," you confirm that you are at least 13 years of age, have read and understood these Terms, and agree to be legally bound by them. If you are using the Service on behalf of a business or organization, you represent that you have authority to bind that entity to these Terms.</p>

      <h3 className="text-foreground font-semibold">2. Description of Service</h3>
      <p>GameZoo Central is a browser-based gaming platform offering a curated catalog of casual games. The Service is available under the following tiers:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Free Tier:</strong> Access to a rotating selection of free games with daily play limits and ad-supported features.</li>
        <li><strong>Pro Tier:</strong> Unlimited access to the full game catalog, removal of daily limits, and access to exclusive Pro content, available via monthly or annual subscription.</li>
        <li><strong>Ultra Tier:</strong> All Pro features plus access to exclusive Ultra-only game categories, AI-personalized experiences, priority support, and early access to new releases, available via monthly or annual subscription.</li>
        <li><strong>Gem Packs:</strong> In-platform virtual currency ("Gems") purchasable for use on cosmetics, power-ups, and additional content within the Service.</li>
      </ul>

      <h3 className="text-foreground font-semibold">3. Account Registration</h3>
      <p>To access certain features of the Service, you must register for an account. You agree to provide accurate, current, and complete information during registration and to keep your account information updated. You are responsible for maintaining the confidentiality of your account credentials and for all activity that occurs under your account. You must notify us immediately at nex3info@gmail.com of any unauthorized use of your account.</p>

      <h3 className="text-foreground font-semibold">4. Subscriptions and Billing</h3>
      <h4 className="text-foreground/80 font-medium text-xs">4.1 Subscription Terms</h4>
      <p>Pro and Ultra subscriptions are billed on a recurring basis — monthly or annually — depending on the plan you select at the time of purchase. Your subscription will automatically renew at the end of each billing period unless you cancel prior to the renewal date.</p>
      <h4 className="text-foreground/80 font-medium text-xs">4.2 Payment Methods</h4>
      <p>We accept payment via Credit/Debit Card (processed by Stripe), Apple Pay, Google Pay, and PayPal. By providing payment information, you authorize us to charge your selected payment method for all fees associated with your subscription.</p>
      <h4 className="text-foreground/80 font-medium text-xs">4.3 Price Changes</h4>
      <p>We reserve the right to change subscription pricing at any time. We will provide at least 30 days advance notice of any price change via email to the address associated with your account. Your continued use of the Service after a price change constitutes acceptance of the new pricing.</p>
      <h4 className="text-foreground/80 font-medium text-xs">4.4 Failed Payments</h4>
      <p>If a payment fails, we will attempt to retry the charge. If payment cannot be collected after reasonable attempts, your account may be downgraded to the Free Tier until payment is successfully processed.</p>

      <h3 className="text-foreground font-semibold">5. Virtual Currency — Gems</h3>
      <p>Gems are a virtual currency available for purchase within the Service. Gems have no monetary value, cannot be transferred between accounts, cannot be exchanged for real currency, and expire upon account termination. Gem purchases are final and non-refundable except as expressly stated in our Refund Policy. We reserve the right to modify the availability, pricing, or utility of Gems at any time with reasonable notice.</p>

      <h3 className="text-foreground font-semibold">6. Cancellation</h3>
      <p>You may cancel your subscription at any time through your account settings or by contacting nex3info@gmail.com. Upon cancellation, you will retain access to your subscription tier until the end of the current billing period, after which your account will revert to the Free Tier. Cancellation does not entitle you to a refund for the current billing period except as provided in our Refund Policy.</p>

      <h3 className="text-foreground font-semibold">7. Intellectual Property</h3>
      <p>All content on the Service — including games, graphics, audio, text, software, trademarks, and logos — is owned by or licensed to GameZoo Central Inc. and is protected by Canadian and international intellectual property laws. You are granted a limited, non-exclusive, non-transferable, revocable licence to access and use the Service for personal, non-commercial purposes. You may not copy, modify, distribute, sell, or create derivative works from any content on the Service without our prior written consent.</p>

      <h3 className="text-foreground font-semibold">8. User Conduct</h3>
      <p>You agree not to use the Service in any way that:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Violates any applicable Canadian federal or provincial law or regulation</li>
        <li>Infringes the intellectual property rights of GameZoo or any third party</li>
        <li>Involves cheating, exploiting, or using unauthorized software to manipulate game outcomes or leaderboards</li>
        <li>Harasses, abuses, or harms other users</li>
        <li>Attempts to gain unauthorized access to any part of the Service or its infrastructure</li>
        <li>Involves the collection or harvesting of other users' data without consent</li>
        <li>Involves commercial use of the Service without our prior written authorization</li>
      </ul>

      <h3 className="text-foreground font-semibold">9. Termination</h3>
      <p>We reserve the right to suspend or terminate your account at our sole discretion, with or without notice, for conduct that we determine violates these Terms or is harmful to other users, us, third parties, or the integrity of the Service. Upon termination, your right to use the Service ceases immediately. Unused Gems and subscription time are forfeited upon termination for cause.</p>

      <h3 className="text-foreground font-semibold">10. Disclaimers</h3>
      <p className="uppercase text-xs">The Service is provided "as is" and "as available" without warranties of any kind, either express or implied, including but not limited to implied warranties of merchantability, fitness for a particular purpose, and non-infringement. We do not warrant that the Service will be uninterrupted, error-free, or free of viruses or other harmful components.</p>

      <h3 className="text-foreground font-semibold">11. Limitation of Liability</h3>
      <p className="uppercase text-xs">To the maximum extent permitted by applicable Canadian law, GameZoo Central Inc. shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of or related to your use of the Service, even if we have been advised of the possibility of such damages. Our total cumulative liability to you shall not exceed the greater of (a) the amount you paid us in the 12 months preceding the claim or (b) CAD $100.</p>

      <h3 className="text-foreground font-semibold">12. Governing Law and Dispute Resolution</h3>
      <p>These Terms are governed by the laws of the Province of British Columbia and the federal laws of Canada applicable therein, without regard to conflict of law principles. Any dispute arising from these Terms or your use of the Service shall be resolved by binding arbitration in Vancouver, British Columbia, in accordance with the BC Arbitration Act, except that either party may seek injunctive or other equitable relief in any court of competent jurisdiction.</p>

      <h3 className="text-foreground font-semibold">13. Changes to Terms</h3>
      <p>We reserve the right to modify these Terms at any time. We will notify you of material changes via email or by posting a notice on the Service at least 14 days before the changes take effect. Your continued use of the Service after the effective date constitutes acceptance of the revised Terms.</p>

      <h3 className="text-foreground font-semibold">14. Contact</h3>
      <p>For questions about these Terms, please contact us at:</p>
      <p>GameZoo Central Inc.<br />Email: nex3info@gmail.com<br />Website: gamezoo.lovable.app</p>
    </div>
  );
}

function PrivacyPolicy() {
  return (
    <div className="space-y-4 text-sm text-muted-foreground pr-4">
      <p className="text-xs text-muted-foreground/70">Effective Date: March 13, 2026</p>
      <p>GameZoo Central Inc. ("GameZoo," "we," "us," or "our") is committed to protecting your personal information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use the GameZoo Central platform at gamezoo.lovable.app (the "Service"). This policy complies with Canada's Personal Information Protection and Electronic Documents Act (PIPEDA) and applicable British Columbia privacy legislation.</p>

      <h3 className="text-foreground font-semibold">1. Information We Collect</h3>
      <h4 className="text-foreground/80 font-medium text-xs">1.1 Information You Provide Directly</h4>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Account information:</strong> email address and display name when you register</li>
        <li><strong>Payment information:</strong> processed and stored securely by Stripe, Apple Pay, Google Pay, or PayPal — we do not store your full card number or financial credentials on our servers</li>
        <li><strong>Communications:</strong> messages you send us via support or email</li>
      </ul>
      <h4 className="text-foreground/80 font-medium text-xs">1.2 Information Collected Automatically</h4>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Game data:</strong> scores, session duration, games played, achievements, and progress</li>
        <li><strong>Device information:</strong> browser type, operating system, device type, and screen resolution</li>
        <li><strong>Usage data:</strong> pages visited, features used, click patterns, and session timestamps</li>
        <li><strong>Log data:</strong> IP address, access times, and referring URLs</li>
        <li><strong>Cookies and similar technologies:</strong> session cookies, preference cookies, and analytics identifiers</li>
      </ul>
      <h4 className="text-foreground/80 font-medium text-xs">1.3 Information We Do Not Collect</h4>
      <p>We do not collect sensitive personal information such as government identification numbers, precise geolocation, biometric data, or information about children under 13. We do not sell your personal information to third parties.</p>

      <h3 className="text-foreground font-semibold">2. How We Use Your Information</h3>
      <p>We use the information we collect to:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Create and manage your account and subscription</li>
        <li>Process payments and prevent fraud</li>
        <li>Deliver, maintain, and improve the Service</li>
        <li>Track your game progress, scores, and achievements</li>
        <li>Send transactional emails including receipts, subscription confirmations, and renewal reminders</li>
        <li>Send marketing communications about new games, features, and promotions — with your consent, and with an unsubscribe option in every email</li>
        <li>Analyze usage patterns to understand how players interact with our games</li>
        <li>Respond to your support requests and communications</li>
        <li>Comply with legal obligations</li>
      </ul>

      <h3 className="text-foreground font-semibold">3. Legal Basis for Processing</h3>
      <p>Under PIPEDA, we rely on the following grounds for processing your personal information:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Consent:</strong> for marketing communications and optional analytics</li>
        <li><strong>Contract performance:</strong> to deliver the subscription service you have purchased</li>
        <li><strong>Legitimate interests:</strong> to improve the Service, prevent fraud, and maintain security</li>
        <li><strong>Legal obligation:</strong> to comply with applicable Canadian laws and regulations</li>
      </ul>

      <h3 className="text-foreground font-semibold">4. Cookies and Tracking</h3>
      <p>We use cookies and similar technologies to maintain your session, remember your preferences, and analyze Service usage. You can control cookies through your browser settings. Disabling cookies may limit certain features of the Service. We do not use advertising tracking cookies or sell data to ad networks.</p>

      <h3 className="text-foreground font-semibold">5. How We Share Your Information</h3>
      <p>We do not sell your personal information. We share your information only in the following circumstances:</p>
      <h4 className="text-foreground/80 font-medium text-xs">5.1 Service Providers</h4>
      <p>We share information with trusted third-party service providers who process data on our behalf, including:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Stripe</strong> — payment processing</li>
        <li><strong>Apple Pay / Google Pay</strong> — payment processing</li>
        <li><strong>PayPal</strong> — payment processing</li>
        <li><strong>Analytics providers</strong> — aggregate usage analysis (data is anonymized where possible)</li>
        <li><strong>Email service providers</strong> — transactional and marketing email delivery</li>
      </ul>
      <p>All service providers are contractually required to protect your information and use it only for the purposes for which it was shared.</p>
      <h4 className="text-foreground/80 font-medium text-xs">5.2 Legal Requirements</h4>
      <p>We may disclose your information if required to do so by law, court order, or government authority, or if we believe disclosure is necessary to protect our rights, prevent fraud, or ensure user safety.</p>
      <h4 className="text-foreground/80 font-medium text-xs">5.3 Business Transfers</h4>
      <p>In the event of a merger, acquisition, or sale of assets, your personal information may be transferred to the acquiring entity. We will notify you via email before your information becomes subject to a different privacy policy.</p>

      <h3 className="text-foreground font-semibold">6. Data Retention</h3>
      <p>We retain your personal information for as long as your account is active or as needed to provide the Service. We retain transaction records for seven years as required by Canadian tax law. You may request deletion of your account and associated data at any time (subject to legal retention obligations) by contacting nex3info@gmail.com.</p>

      <h3 className="text-foreground font-semibold">7. Your Rights Under PIPEDA</h3>
      <p>As a Canadian resident, you have the right to:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Access the personal information we hold about you</li>
        <li>Request correction of inaccurate or incomplete information</li>
        <li>Withdraw consent for non-essential processing (such as marketing emails)</li>
        <li>Request deletion of your personal information, subject to legal obligations</li>
        <li>Lodge a complaint with the Office of the Privacy Commissioner of Canada</li>
      </ul>
      <p>To exercise any of these rights, contact us at nex3info@gmail.com. We will respond within 30 days.</p>

      <h3 className="text-foreground font-semibold">8. Data Security</h3>
      <p>We implement industry-standard security measures to protect your personal information, including TLS encryption for data in transit, encrypted storage for sensitive data, access controls limiting employee access to personal information, and regular security reviews. No method of electronic transmission or storage is 100% secure. If we become aware of a data breach that affects your personal information, we will notify you and the Office of the Privacy Commissioner of Canada in accordance with PIPEDA requirements.</p>

      <h3 className="text-foreground font-semibold">9. International Data Transfers</h3>
      <p>Our service providers may process data outside of Canada, including in the United States. Where this occurs, we ensure appropriate safeguards are in place through contractual protections consistent with PIPEDA requirements.</p>

      <h3 className="text-foreground font-semibold">10. Children's Privacy</h3>
      <p>The Service is not directed to children under the age of 13. We do not knowingly collect personal information from children under 13. If we discover that a child under 13 has provided us with personal information, we will delete it immediately. If you believe your child has provided us with personal information, contact us at nex3info@gmail.com.</p>

      <h3 className="text-foreground font-semibold">11. Changes to This Policy</h3>
      <p>We may update this Privacy Policy from time to time. We will notify you of material changes via email and by posting the updated policy on the Service with a revised effective date. Your continued use of the Service after changes are posted constitutes acceptance of the updated policy.</p>

      <h3 className="text-foreground font-semibold">12. Contact and Complaints</h3>
      <p>For privacy-related questions, concerns, or to exercise your rights, contact our Privacy Officer at:</p>
      <p>GameZoo Central Inc.<br />Email: nex3info@gmail.com<br />Website: gamezoo.lovable.app</p>
      <p>If you are not satisfied with our response, you may contact the Office of the Privacy Commissioner of Canada at www.priv.gc.ca or 1-800-282-1376.</p>
    </div>
  );
}

function RefundPolicy() {
  return (
    <div className="space-y-4 text-sm text-muted-foreground pr-4">
      <p className="text-xs text-muted-foreground/70">Effective Date: March 13, 2026</p>
      <p>This Refund Policy describes how GameZoo Central Inc. ("GameZoo," "we," "us," or "our") handles refund requests for subscriptions and virtual currency (Gems) purchased through the GameZoo Central platform at gamezoo.lovable.app. This policy is designed to be fair, transparent, and compliant with applicable Canadian consumer protection legislation, including the British Columbia Business Practices and Consumer Protection Act.</p>

      <h3 className="text-foreground font-semibold">1. Subscriptions</h3>
      <h4 className="text-foreground/80 font-medium text-xs">1.1 New Subscriptions — 7-Day Satisfaction Guarantee</h4>
      <p>If you are a first-time subscriber to either the Pro or Ultra tier, you are eligible for a full refund if you request it within 7 days of your initial subscription purchase date. To request a refund under this guarantee, contact us at nex3info@gmail.com with your account email and the reason for your request. Refunds under this provision will be processed within 5–10 business days to your original payment method.</p>
      <h4 className="text-foreground/80 font-medium text-xs">1.2 Renewal Charges</h4>
      <p>Subscription renewals — monthly or annual — are processed automatically. If you did not intend to renew your subscription and contact us within 48 hours of the renewal charge, we will review your request and, at our sole discretion, may issue a full or partial refund. We strongly recommend cancelling your subscription through your account settings before the renewal date if you do not wish to continue.</p>
      <h4 className="text-foreground/80 font-medium text-xs">1.3 Mid-Period Cancellations</h4>
      <p>If you cancel your subscription during an active billing period, you will retain access to your subscription tier until the end of that period. We do not provide prorated refunds for unused days within a billing period, except at our sole discretion in exceptional circumstances.</p>
      <h4 className="text-foreground/80 font-medium text-xs">1.4 Annual Subscriptions</h4>
      <p>Annual subscriptions cancelled after the 7-day satisfaction guarantee period are not eligible for refunds. If you cancel an annual subscription, you will retain access until the end of the annual period. We recommend starting with a monthly subscription if you are uncertain about your commitment.</p>

      <h3 className="text-foreground font-semibold">2. Gem Packs — Virtual Currency</h3>
      <h4 className="text-foreground/80 font-medium text-xs">2.1 General Policy</h4>
      <p>All Gem pack purchases are final and non-refundable once the Gems have been credited to your account. This applies regardless of whether the Gems have been spent, as Gems are digital goods delivered immediately upon purchase.</p>
      <h4 className="text-foreground/80 font-medium text-xs">2.2 Exceptions</h4>
      <p>We may, at our sole discretion, issue a refund for Gem purchases in the following circumstances:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Duplicate charges resulting from a technical error on our platform</li>
        <li>Unauthorized purchases made without your consent (subject to verification)</li>
        <li>Gems not delivered to your account due to a documented technical failure</li>
      </ul>
      <p>To request a Gem refund under these exceptions, contact nex3info@gmail.com within 14 days of the purchase with your account email, transaction details, and a description of the issue.</p>

      <h3 className="text-foreground font-semibold">3. Starter Packs and Promotional Offers</h3>
      <p>Starter packs and limited-time promotional offers are non-refundable. These offers are made available at a significant discount as a one-time purchase and are clearly marked as such at the time of purchase.</p>

      <h3 className="text-foreground font-semibold">4. Chargebacks</h3>
      <p>If you initiate a chargeback with your bank or payment provider without first contacting us to resolve the issue, we reserve the right to suspend or permanently terminate your account pending investigation. We encourage you to contact us first at nex3info@gmail.com — most issues can be resolved quickly without a formal dispute.</p>

      <h3 className="text-foreground font-semibold">5. How to Request a Refund</h3>
      <p>To request a refund for an eligible purchase:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Email us at nex3info@gmail.com with the subject line "Refund Request"</li>
        <li>Include your account email address</li>
        <li>Include the date of purchase and the product purchased (subscription tier or Gem pack)</li>
        <li>Briefly describe the reason for your refund request</li>
      </ul>
      <p>We aim to respond to all refund requests within 2 business days. Approved refunds are typically processed within 5–10 business days, though timing may vary depending on your payment method and financial institution.</p>

      <h3 className="text-foreground font-semibold">6. Payment Method Specific Notes</h3>
      <h4 className="text-foreground/80 font-medium text-xs">Stripe (Credit / Debit Card)</h4>
      <p>Refunds processed via Stripe will appear on your original credit or debit card statement within 5–10 business days.</p>
      <h4 className="text-foreground/80 font-medium text-xs">Apple Pay</h4>
      <p>Refunds to Apple Pay transactions are returned to the original payment method associated with your Apple ID. Processing times follow Apple's standard timelines.</p>
      <h4 className="text-foreground/80 font-medium text-xs">Google Pay</h4>
      <p>Refunds to Google Pay transactions are returned to the original payment method. Processing times follow Google's standard timelines.</p>
      <h4 className="text-foreground/80 font-medium text-xs">PayPal</h4>
      <p>Refunds processed via PayPal will be returned to your PayPal account balance or original funding source within 3–5 business days.</p>

      <h3 className="text-foreground font-semibold">7. Consumer Protection Rights</h3>
      <p>Nothing in this Refund Policy is intended to limit or exclude any rights you may have under Canadian consumer protection legislation, including the British Columbia Business Practices and Consumer Protection Act. If you believe your statutory rights have not been respected, you may contact Consumer Protection BC at consumerprotectionbc.ca or 1-888-564-9963.</p>

      <h3 className="text-foreground font-semibold">8. Changes to This Policy</h3>
      <p>We reserve the right to modify this Refund Policy at any time. Changes will be posted on the Service with a revised effective date. Purchases made prior to a policy change are governed by the policy in effect at the time of purchase.</p>

      <h3 className="text-foreground font-semibold">9. Contact</h3>
      <p>For all refund-related inquiries:</p>
      <p>GameZoo Central Inc.<br />Email: nex3info@gmail.com<br />Website: gamezoo.lovable.app<br />Response time: within 7–14 business days</p>
    </div>
  );
}

export default function LegalDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="underline hover:text-primary transition-colors">Legal</button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle>Legal</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="terms">
          <TabsList className="w-full">
            <TabsTrigger value="terms" className="flex-1">Terms of Service</TabsTrigger>
            <TabsTrigger value="privacy" className="flex-1">Privacy Policy</TabsTrigger>
            <TabsTrigger value="refund" className="flex-1">Refund Policy</TabsTrigger>
          </TabsList>
          <ScrollArea className="h-[60vh] mt-4">
            <TabsContent value="terms"><TermsOfService /></TabsContent>
            <TabsContent value="privacy"><PrivacyPolicy /></TabsContent>
            <TabsContent value="refund"><RefundPolicy /></TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
