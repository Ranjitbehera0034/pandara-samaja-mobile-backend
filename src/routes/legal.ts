import { FastifyInstance } from 'fastify';

// Public, unauthenticated legal pages required for Play Store submission
// (Play Console needs a live URL for the Data Safety section, and the app's
// own Settings screen links here). Kept as static server-rendered HTML
// rather than app screens since Play Console specifically requires a
// public web URL, not just in-app content.

const PAGE_STYLE = `
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; max-width: 720px; margin: 0 auto; padding: 32px 20px 80px; color: #1a1a1a; line-height: 1.6; }
  h1 { font-size: 24px; margin-bottom: 4px; }
  .updated { color: #666; font-size: 14px; margin-bottom: 32px; }
  h2 { font-size: 18px; margin-top: 32px; }
  p, li { font-size: 15px; }
  ul { padding-left: 20px; }
  a { color: #0a66c2; }
`;

const EFFECTIVE_DATE = 'January 2, 2027';
const CONTACT_EMAIL = 'nikhilaodishapandarasamaja@gmail.com';
const APP_PACKAGE = 'in.nikhilaodishapandarasamaja.app';

const privacyPolicyHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Privacy Policy — Pandara Samaja</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<h1>Privacy Policy</h1>
<p class="updated">Effective date: ${EFFECTIVE_DATE}</p>

<p>This Privacy Policy explains how Nikhila Odisha Pandara Samaja ("Pandara Samaja", "we", "us") accesses, collects, uses, shares, and protects information through the <strong>Pandara Samaja</strong> mobile app (package ID: <code>${APP_PACKAGE}</code>, "the App"). The App is a private membership app for verified members of the Pandara Samaja community.</p>

<p>This Privacy Policy is publicly accessible without requiring a login or account.</p>

<h2>Information We Collect</h2>
<ul>
  <li><strong>Membership &amp; registration data:</strong> membership number, head-of-household name, mobile number, gender, address (village, panchayat, taluka, district), and optional demographic details (such as occupation, blood group, age, and marital status), plus details of family members registered under the same membership (name, relation, gender, mobile number, photo).</li>
  <li><strong>Content you provide:</strong> profile photo, posts (text, photos, videos, audio), stories, comments, likes, poll votes, job board submissions and edit suggestions (including any contact phone number included in a job posting), song competition registrations and performance videos, and — only if you choose to use the Matrimony feature — a matrimony profile and photos.</li>
  <li><strong>Direct messages (Chat):</strong> messages you send and receive with other verified members, read status, and any message reports you submit for moderation.</li>
  <li><strong>AI Helper (optional):</strong> if you choose to use the in-app Member Helper Bot, your typed question and up to 4 recent chat turns are processed to generate an answer. Phone numbers and email addresses are automatically stripped before sending to the AI provider. Do not enter passwords, OTPs, or sensitive personal data into the AI Helper. Any AI response you flag is stored for admin safety review.</li>
  <li><strong>Live streaming:</strong> if you start or watch a live stream, your video/audio (or the video/audio you view) is transmitted in real time to other viewers, and live comments are visible to viewers in real time. Live streams and live comments are not recorded or stored by the App.</li>
  <li><strong>Device permissions:</strong>
    <ul>
      <li><strong>Camera &amp; Microphone:</strong> accessed only when you choose to take photos, record videos/audio for posts, stories, or song competition entries, or start a live stream.</li>
      <li><strong>Photos &amp; Media:</strong> accessed only when you choose to upload a profile photo, post/story media, matrimony photo, job notice, or competition video.</li>
    </ul>
  </li>
  <li><strong>Verification data:</strong> your mobile number is verified via Firebase Phone Authentication (OTP).</li>
  <li><strong>Device &amp; usage data:</strong> basic activity logs (such as login events, action timestamps, and daily request counts, IP addresses, user agent strings) for account security, analytics, and support, and a push notification token if you enable notifications.</li>
</ul>

<p>When you report a concern, we record the details, time, membership number and phone number for administrator review. Matrimony access requests record your account identity and an administrator’s eligibility decision. Do not send identity documents in a report. Contact us to request access, correction or deletion. Safety records may be retained as needed for active investigations or legal obligations.</p>

<h2>How We Use Information</h2>
<ul>
  <li>To operate the member directory and community features (feed, stories, events, chat, jobs, courses, song competitions, live streaming, and matrimony)</li>
  <li>To verify your identity via OTP at login (including admin OTP verification)</li>
  <li>To enable communication between members (posts, comments, direct messages, live comments)</li>
  <li>To send push notifications you have opted into (such as messages, community posts, announcements, matrimony updates, and job deadline reminders)</li>
  <li>To review content and messages that other members report, for community safety and fraud prevention</li>
  <li>To respond to support and data requests</li>
</ul>

<h2>Sharing of Information &amp; Visibility</h2>
<p>We do not sell your personal data. We share information only with service providers that help us operate the App:</p>
<ul>
  <li><strong>Firebase / Google</strong> — phone number OTP verification, media storage, and push notification delivery (FCM)</li>
  <li><strong>Expo (Expo Push Notification Service)</strong> — routing and delivering push notifications to your device</li>
  <li><strong>Render.com</strong> — application hosting and PostgreSQL database</li>
  <li><strong>LiveKit Cloud</strong> — real-time live video streaming infrastructure</li>
  <li><strong>Google Gemini API</strong> — processing optional AI Helper Bot questions (with phone numbers and emails stripped before sending; note that under Google's free-tier API terms, prompts sent to the AI Helper may be used by Google to improve its services)</li>
</ul>
<p>Content you post (photos, posts, stories, song competition entries, approved job postings, and your matrimony profile if enabled) is visible to other verified members of the App according to that feature's visibility rules. To help protect member privacy, female members' mobile numbers are masked from other members in the directory.</p>

<h2>Data Retention</h2>
<p>We retain your information for as long as your membership record is active in the community, or until you request deletion, except where retention is required by applicable law or for legitimate security/audit obligations.</p>

<h2 id="data-deletion">Account &amp; Data Deletion</h2>
<p>You can manage and delete your data in the following ways:</p>
<ul>
  <li>You can delete your own posts, stories, and comments directly inside the App at any time.</li>
  <li>You can opt out of the Matrimony feature at any time.</li>
  <li>You can disable push notifications in your device or App settings.</li>
  <li>To request full account and personal data deletion, email <a href="mailto:${CONTACT_EMAIL}?subject=Data%20Deletion%20Request">${CONTACT_EMAIL}</a> with the subject <strong>"Data Deletion Request"</strong> and include your membership number and registered mobile number so we can verify your identity. Full instructions are also available at <a href="/delete-account">/delete-account</a>.</li>
</ul>

<h2>Your Choices &amp; Rights</h2>
<p>You may request access to, correction of, or deletion of your personal data by contacting us using the email address below.</p>

<h2>Children's Privacy &amp; Safety</h2>
<p>The App is intended for use by adult members of the Pandara Samaja community (18+). Family member records may include the names of minors as part of a household's membership record, submitted and managed by the adult head of household. The App is not designed for direct, independent use by children. We maintain zero tolerance for Child Sexual Abuse and Exploitation (CSAE) — see our <a href="/child-safety">Child Safety Standards</a>.</p>

<h2>Security</h2>
<p>We use industry-standard measures including encrypted connections (HTTPS/TLS), private cloud storage accessed only via time-limited signed links, and OTP/token-based authentication. If you opt in to Biometric Lock (fingerprint or face unlock), verification is handled strictly on your device by the Android/iOS operating system and your biometric data is never transmitted to or stored on our servers. No method of transmission or storage is 100% secure.</p>

<h2>Changes to This Policy</h2>
<p>We may update this Privacy Policy from time to time. Continued use of the App after changes are posted constitutes acceptance of the updated policy.</p>

<h2>Contact Us</h2>
<p>Questions about this policy or your data can be sent to <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>
</body>
</html>`;

const deleteAccountHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Account &amp; Data Deletion — Pandara Samaja</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<h1>Account &amp; Data Deletion</h1>
<p class="updated">App: Pandara Samaja (<code>${APP_PACKAGE}</code>) &middot; Operator: Nikhila Odisha Pandara Samaja</p>

<p>This page explains how you can request deletion of your Pandara Samaja app account and associated personal data. No login is required to view this page.</p>

<h2>How to Request Deletion</h2>
<p>In the app, open Settings and choose Request account deletion. Confirm to send your membership and phone numbers to administrators. This starts a request and does not immediately erase data. Alternatively, use email without signing in.</p>
<ol>
  <li>Send an email to <a href="mailto:${CONTACT_EMAIL}?subject=Data%20Deletion%20Request">${CONTACT_EMAIL}</a> with the subject line <strong>"Data Deletion Request"</strong>.</li>
  <li>Include your <strong>membership number</strong> and <strong>registered mobile number</strong> (or full name and village if you do not have your membership number) so we can verify your identity and protect your account from unauthorized requests.</li>
  <li>Specify whether you want to delete your entire account/membership profile data or specific items (such as a matrimony profile, post, or uploaded media).</li>
</ol>

<p>Disabling notifications or uninstalling the app does not delete your account.</p>

<h2>What Happens After a Request</h2>
<p>Once we verify your identity, we will delete your requested account data (such as app profile details, uploaded photos/media, messages, push tokens, eligibility records, and optional matrimony/contest entries), except for any records we are required to retain by applicable law or legitimate community record-keeping/security obligations. We will confirm by email once your request is processed.</p>

<h2>Related Policies</h2>
<p>See our <a href="/privacy-policy">Privacy Policy</a>, <a href="/terms-of-service">Terms of Service</a>, and <a href="/child-safety">Child Safety Standards</a>.</p>
</body>
</html>`;

const childSafetyHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Child Safety Standards (CSAE Policy) — Pandara Samaja</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<h1>Child Safety Standards (CSAE Policy)</h1>
<p class="updated">App Name: <strong>Pandara Samaja</strong> (<code>${APP_PACKAGE}</code>) &middot; Developer / Operator: <strong>Nikhila Odisha Pandara Samaja</strong> &middot; Effective date: January 2, 2027</p>

<p><strong>Pandara Samaja explicitly prohibits Child Sexual Abuse and Exploitation (CSAE) and Child Sexual Abuse Material (CSAM).</strong></p>
<p>This publicly accessible web page publishes the official Child Safety Standards for the <strong>Pandara Samaja</strong> mobile application (<code>${APP_PACKAGE}</code>), operated by <strong>Nikhila Odisha Pandara Samaja</strong>. No login or account is required to view these standards from anywhere in the world.</p>

<p><strong>Nikhila Odisha Pandara Samaja</strong> enforces a strict <strong>zero-tolerance policy</strong> against Child Sexual Abuse and Exploitation (CSAE) and Child Sexual Abuse Material (CSAM) across every feature of the Pandara Samaja app, including posts, stories, comments, direct messages (chat), live streams, job submissions, song competition entries, and matrimony profiles.</p>

<h2>Prohibited Content &amp; Conduct</h2>
<ul>
  <li>Creating, uploading, sharing, requesting, storing, or promoting any Child Sexual Abuse Material (CSAM) or Child Sexual Abuse and Exploitation (CSAE) content is strictly prohibited.</li>
  <li>Grooming, sexualization, sextortion, trafficking, harassment, or any inappropriate contact involving minors is strictly prohibited.</li>
  <li>The Pandara Samaja app is intended exclusively for verified adult members of the community (<strong>18+</strong>). Direct, independent use by minors is not permitted.</li>
</ul>

<h2>In-App Reporting &amp; Feedback Mechanism</h2>
<ul>
  <li>Report posts, stories and job listings using Report. In Chat, report the sender. Blocking is separate.</li>
  <li>For other content or users, open Settings and choose Report a safety concern. Include the feature, account, time and a description. Never download, forward or attach suspected abuse material.</li>
  <li>Members can instantly block unwanted contacts inside Chat so those users can no longer message them.</li>
  <li>Any member or non-member may also report a child safety concern directly by emailing the designated Child Safety Point of Contact below.</li>
</ul>

<h2>Enforcement &amp; Compliance with Child Safety Laws</h2>
<ul>
  <li>All child safety and CSAE/CSAM reports are prioritized and reviewed promptly by Administrators.</li>
  <li>Confirmed violations result in immediate content removal and permanent account suspension/termination.</li>
  <li>We comply with all applicable child safety laws, including India's <strong>Protection of Children from Sexual Offences (POCSO) Act</strong> and the <strong>Information Technology Act</strong>, and report confirmed CSAM to law enforcement and relevant authorities (including the National Center for Missing &amp; Exploited Children (NCMEC) or regional cybercrime reporting portals where applicable).</li>
</ul>

<h2>Designated Child Safety Point of Contact</h2>
<p>If you have any questions, feedback, or wish to report a child safety or CSAE/CSAM concern regarding the <strong>Pandara Samaja</strong> app, please contact our designated Child Safety team immediately:</p>
<ul>
  <li><strong>Team / Role:</strong> Child Safety Officer &amp; Admin Moderation Team, Nikhila Odisha Pandara Samaja</li>
  <li><strong>Email:</strong> <a href="mailto:${CONTACT_EMAIL}?subject=Child%20Safety%20Report">${CONTACT_EMAIL}</a> (Subject: <strong>"Child Safety Report"</strong>)</li>
  <li><strong>Response Target:</strong> Urgent CSAE/CSAM reports are acknowledged and escalated as quickly as possible (target within 24 hours).</li>
</ul>

<h2>Related Policies</h2>
<p>See our <a href="/privacy-policy">Privacy Policy</a>, <a href="/terms-of-service">Terms of Service</a>, and <a href="/delete-account">Account &amp; Data Deletion</a> instructions.</p>
</body>
</html>`;

const termsOfServiceHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Terms of Service — Pandara Samaja</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<h1>Terms of Service</h1>
<p class="updated">Effective date: ${EFFECTIVE_DATE}</p>

<p>These Terms of Service ("Terms") govern your use of the <strong>Pandara Samaja</strong> mobile app (package ID: <code>${APP_PACKAGE}</code>, "the App"), operated by Nikhila Odisha Pandara Samaja. By using the App, you agree to these Terms.</p>

<h2>Eligibility</h2>
<p>The App is available only to verified members of the Pandara Samaja community, identified by a registered membership number and mobile number.</p>

<h2>Your Account</h2>
<p>You are responsible for keeping your login and mobile number secure, and for providing accurate registration information. Contact us if you believe your account has been accessed without authorization.</p>

<h2>Acceptable Use</h2>
<p>When using the App (including posts, stories, comments, direct messages, job submissions, and song competition entries), you agree not to post or transmit content that is illegal, fraudulent, abusive, harassing, obscene, or defamatory, and not to impersonate another person, spam other members, or otherwise disrupt the community.</p>

<h2>Content Ownership &amp; License</h2>
<p>You retain ownership of content you post. By posting content in the App, you grant Pandara Samaja a license to display that content to other verified members within the App.</p>

<h2>Moderation</h2>
<p>Content, job listings, competition entries, and direct messages may be reported by other members and reviewed by Admins, who may remove content or suspend accounts that violate these Terms.</p>

<h2>Live Streaming</h2>
<p>The same conduct rules that apply to posted content apply during live streams. Live streams are not recorded or stored.</p>

<h2>Matrimony Feature</h2>
<p>The Matrimony feature is provided as a convenience to help adult (18+) members connect. Pandara Samaja does not guarantee matches and does not vet candidates beyond verifying community membership. You interact with other members through this feature at your own discretion.</p>

<h2>Child Safety (CSAE Zero Tolerance)</h2>
<p>We strictly prohibit Child Sexual Abuse and Exploitation (CSAE) and Child Sexual Abuse Material (CSAM). Violations result in immediate removal and permanent account termination. Read our <a href="/child-safety">Child Safety Standards</a>.</p>

<h2>Jobs &amp; Government Notice Disclaimer</h2>
<p>The Jobs section aggregates publicly available government and private job notices for community convenience. Pandara Samaja is <strong>not</strong> affiliated with or representing any government entity.</p>

<h2>Disclaimer &amp; Limitation of Liability</h2>
<p>The App is provided "as is." Pandara Samaja is not liable for user-generated content or for interactions between members that occur through the App.</p>

<h2>Termination</h2>
<p>Admins may suspend or terminate accounts that violate these Terms.</p>

<h2>Governing Law</h2>
<p>These Terms are governed by the laws of India.</p>

<h2>Changes to These Terms</h2>
<p>We may update these Terms from time to time. Continued use of the App after changes are posted constitutes acceptance of the updated Terms.</p>

<h2>Contact Us</h2>
<p>Questions about these Terms can be sent to <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>
</body>
</html>`;

export default async function legalRoutes(fastify: FastifyInstance) {
  const sendHtml = (html: string) => async (_req: any, reply: any) => {
    reply
      .type('text/html; charset=utf-8')
      .header('Cache-Control', 'public, max-age=3600')
      .send(html);
  };

  fastify.get('/privacy-policy', sendHtml(privacyPolicyHtml));
  fastify.get('/privacy-policy/', sendHtml(privacyPolicyHtml));

  fastify.get('/terms-of-service', sendHtml(termsOfServiceHtml));
  fastify.get('/terms-of-service/', sendHtml(termsOfServiceHtml));

  fastify.get('/delete-account', sendHtml(deleteAccountHtml));
  fastify.get('/delete-account/', sendHtml(deleteAccountHtml));

  fastify.get('/child-safety', sendHtml(childSafetyHtml));
  fastify.get('/child-safety/', sendHtml(childSafetyHtml));
}
