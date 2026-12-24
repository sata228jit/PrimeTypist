import React, { useState } from 'react';
import { X, Shield, FileText, Lock, Cookie, Mail, Users, AlertTriangle, Scale, Copyright } from 'lucide-react';

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: string;
}

export type LegalTabId =
  | 'privacy'
  | 'terms'
  | 'disclaimer'
  | 'copyright'
  | 'cookies'
  | 'contact'
  | 'community'
  | 'grievance';

export const LegalModal: React.FC<LegalModalProps> = ({ isOpen, onClose, initialTab = 'privacy' }) => {
  const [activeTab, setActiveTab] = useState<LegalTabId>(
    (initialTab as LegalTabId) || 'privacy'
  );

  if (!isOpen) return null;

  const tabs: { id: LegalTabId; label: string; icon: React.ReactNode }[] = [
    { id: 'privacy', label: 'Privacy Policy', icon: <Lock className="w-4 h-4 text-emerald-500" /> },
    { id: 'terms', label: 'Terms & Conditions', icon: <Scale className="w-4 h-4 text-blue-500" /> },
    { id: 'disclaimer', label: 'Website Disclaimer', icon: <AlertTriangle className="w-4 h-4 text-amber-500" /> },
    { id: 'copyright', label: 'Copyright Notice', icon: <Copyright className="w-4 h-4 text-purple-500" /> },
    { id: 'cookies', label: 'Cookie Policy', icon: <Cookie className="w-4 h-4 text-orange-500" /> },
    { id: 'contact', label: 'Contact Us', icon: <Mail className="w-4 h-4 text-sky-500" /> },
    { id: 'community', label: 'Community Guidelines', icon: <Users className="w-4 h-4 text-emerald-400" /> },
    { id: 'grievance', label: 'Grievance Policy', icon: <Shield className="w-4 h-4 text-rose-500" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 shrink-0">
          <div>
            <h2 id="legal-modal-title" className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>PrimeTypist Legal &amp; Compliance Center</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Transparent operational policies prepared for free public launch in India (DPDP &amp; IT Rules compliant).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close legal modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Layout: Sidebar navigation + content area */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
          {/* Sidebar Tab List */}
          <div className="w-full md:w-72 bg-slate-50 dark:bg-slate-950/60 border-r border-slate-200 dark:border-slate-800 p-3 overflow-y-auto shrink-0 flex md:flex-col gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap md:whitespace-normal ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className={isActive ? 'text-white' : ''}>{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Content Area */}
          <div className="flex-1 p-6 md:p-8 overflow-y-auto text-slate-700 dark:text-slate-300 text-sm leading-relaxed space-y-6">
            {activeTab === 'privacy' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Privacy Policy</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Last updated: January 2026 · PrimeTypist Operations</p>
                </div>
                <p>
                  Welcome to PrimeTypist. We respect your privacy and are committed to protecting your personal data in accordance with applicable Indian laws, including the Digital Personal Data Protection Act (DPDP), 2023.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">1. Information We Collect</h4>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                  <li><strong>Account Details:</strong> Display name and user profile preferences you voluntarily set.</li>
                  <li><strong>Typing Statistics:</strong> Words per minute (WPM), accuracy percentages, test history, lesson progress, and game high scores.</li>
                  <li><strong>Device &amp; Session Data:</strong> Local storage session tokens (following a 24h + 5h retention policy) required to maintain your active login and saved settings without tracking you across third-party websites.</li>
                </ul>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">2. Purpose of Collection</h4>
                <p className="text-xs sm:text-sm">
                  The collected data is used exclusively to provide touch typing instruction, track personal typing speed progress, power multiplayer typing rooms and leaderboards, and save your preferences securely on your device or our secure backend database.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">3. Data Protection &amp; Security</h4>
                <p className="text-xs sm:text-sm">
                  We employ industry-standard encryption in transit (HTTPS) and secure storage practices. We do not sell, rent, or trade your personal information to third-party marketers.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">4. User Rights &amp; Account Deletion</h4>
                <p className="text-xs sm:text-sm">
                  You have the right to review, update, or permanently delete your account data at any time. You can clear your local progress or use the account removal option in your profile settings to completely wipe your stored records.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">5. Contact Information</h4>
                <p className="text-xs sm:text-sm">
                  For privacy-related inquiries, please reach out via our Contact Us section or email our designated compliance officer at support@primetypist.example.
                </p>
              </div>
            )}

            {activeTab === 'terms' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Terms &amp; Conditions</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Please read these terms carefully before accessing or using PrimeTypist.</p>
                </div>
                <p>
                  By accessing or using PrimeTypist, you agree to be bound by these Terms &amp; Conditions. If you do not agree to all terms, please do not use the platform.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">1. Acceptable Use</h4>
                <p className="text-xs sm:text-sm">
                  PrimeTypist is provided as a free educational and recreational platform for touch typing practice, typing tests, grammar exercises, and typing games. Users agree to use the website solely for lawful purposes.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">2. Account Responsibilities</h4>
                <p className="text-xs sm:text-sm">
                  You are responsible for maintaining the confidentiality of your account credentials and for all activities conducted under your account. You agree not to share your account or allow automated bots to operate on your behalf.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">3. Anti-Cheating &amp; Fair Play</h4>
                <p className="text-xs sm:text-sm">
                  Typing scores, WPM records, and multiplayer match outcomes are validated through standard heuristics. The use of macro scripts, automated keystroke injectors, or exploit tools is strictly prohibited and will result in score disqualification or account suspension.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">4. Service Availability</h4>
                <p className="text-xs sm:text-sm">
                  PrimeTypist is offered on an &quot;as-is&quot; and &quot;as-available&quot; basis without warranties of uninterrupted uptime. We reserve the right to modify, suspend, or discontinue any feature without prior notice.
                </p>
              </div>
            )}

            {activeTab === 'disclaimer' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Website Disclaimer</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">General informational and educational limitations.</p>
                </div>
                <p className="text-xs sm:text-sm">
                  The information and software provided on PrimeTypist are for general educational, skill-building, and entertainment purposes only.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">1. No Professional Guarantee</h4>
                <p className="text-xs sm:text-sm">
                  While our typing lessons, 10 crore grammar engine, and typing games are designed to substantially improve keyboard proficiency, we make no explicit guarantees regarding employment outcomes, professional certification speeds, or specific typing benchmarks.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">2. External Links &amp; Network Resilience</h4>
                <p className="text-xs sm:text-sm">
                  PrimeTypist may contain links to external web resources or optional ad networks. We assume no responsibility for the content, privacy practices, or availability of external sites.
                </p>
              </div>
            )}

            {activeTab === 'copyright' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Copyright Notice</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Intellectual property and ownership.</p>
                </div>
                <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50">
                  <p className="text-base font-bold text-purple-900 dark:text-purple-200">
                    &copy; 2026 PrimeTypist. All rights reserved.
                  </p>
                </div>
                <p className="text-xs sm:text-sm">
                  All original software code, user interface designs, custom typing lesson modules, grammar word databases, arcade game rules, and graphical assets compiled within PrimeTypist are protected by applicable copyright laws.
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Note: PrimeTypist operates as an independent free typing education platform. We do not claim official government registration certificates, trademark registry numbers, or corporate monopoly rights.
                </p>
              </div>
            )}

            {activeTab === 'cookies' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Cookie Policy</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Use of local storage and essential session tokens.</p>
                </div>
                <p className="text-xs sm:text-sm">
                  PrimeTypist uses browser local storage and essential session tokens rather than intrusive tracking cookies.
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">1. What We Store Locally</h4>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                  <li><strong>Session Tokens:</strong> Retained for active login sessions (following our 24h + 5h session policy).</li>
                  <li><strong>User Preferences:</strong> Dark/light mode theme selection, sound volume settings, and keyboard layout configuration.</li>
                  <li><strong>Progress Cache:</strong> Your recent typing test scores and completed lessons saved locally for instant offline loading.</li>
                </ul>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">2. Third-Party Trackers</h4>
                <p className="text-xs sm:text-sm">
                  We do not utilize third-party cross-site profiling cookies or invasive advertising tracking beacons.
                </p>
              </div>
            )}

            {activeTab === 'contact' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Contact Us</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Get in touch with the PrimeTypist operations team.</p>
                </div>
                <p className="text-xs sm:text-sm">
                  We value your feedback, bug reports, and feature suggestions. You can reach out to our team through the following official channels:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <h5 className="font-semibold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Support Email</h5>
                    <p className="text-blue-600 dark:text-blue-400 font-medium text-sm mt-1">support@primetypist.example</p>
                    <p className="text-[11px] text-slate-500 mt-1">Response time: within 24–48 hours</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <h5 className="font-semibold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Operational Headquarters</h5>
                    <p className="text-slate-700 dark:text-slate-300 font-medium text-sm mt-1">AGHX Studio · India</p>
                    <p className="text-[11px] text-slate-500 mt-1">Digital-first distributed team</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'community' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Community Guidelines</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Maintaining a positive, safe, and fair typing environment.</p>
                </div>
                <p className="text-xs sm:text-sm">
                  PrimeTypist hosts global typing rooms, multiplayer competitions, and public leaderboards. To ensure an encouraging and respectful environment for learners of all ages, all users must adhere to these guidelines:
                </p>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">Prohibited Conduct</h4>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                  <li><strong>Harassment &amp; Bullying:</strong> Derogatory remarks, hate speech, or toxic behavior in multiplayer typing rooms will not be tolerated.</li>
                  <li><strong>Spam &amp; Advertising:</strong> Unsolicited promotional links or spamming chat messages.</li>
                  <li><strong>Cheating &amp; Score Manipulation:</strong> Utilizing automated typing scripts to tamper with global leaderboards.</li>
                  <li><strong>Inappropriate Usernames:</strong> Offensive or misleading account display names.</li>
                </ul>
                <p className="text-xs sm:text-sm pt-2">
                  Violations of these guidelines may result in temporary chat restriction or permanent account suspension.
                </p>
              </div>
            )}

            {activeTab === 'grievance' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Complaint and Grievance Policy</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">In compliance with Information Technology (IT) Rules, India.</p>
                </div>
                <p className="text-xs sm:text-sm">
                  In accordance with the Information Technology Act, 2000 and the IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2011, PrimeTypist has established a Grievance Redressal Mechanism for addressing user complaints, content concerns, or data privacy grievances.
                </p>
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 space-y-2">
                  <h4 className="font-semibold text-rose-900 dark:text-rose-200">Designated Grievance Officer</h4>
                  <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-300">
                    <strong>Name / Title:</strong> Grievance Redressal Officer, PrimeTypist Legal Desk<br />
                    <strong>Email:</strong> grievance@primetypist.example<br />
                    <strong>Working Hours:</strong> Monday to Friday (9:00 AM – 6:00 PM IST)
                  </p>
                </div>
                <h4 className="font-semibold text-slate-900 dark:text-white pt-2">Redressal Timeline</h4>
                <p className="text-xs sm:text-sm">
                  All grievances submitted to the Grievance Officer will be formally acknowledged within <strong>24 hours</strong> of receipt and resolved within <strong>15 days</strong> in accordance with applicable Indian regulations.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer of modal */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            &copy; 2026 PrimeTypist. All rights reserved.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
          >
            Close &amp; Return
          </button>
        </div>
      </div>
    </div>
  );
};
