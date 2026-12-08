import { Link } from "react-router-dom";
import { LegalPage } from "@/components/landing/LegalPage";
import { CONTACT_HREF, CONTACT_LABEL } from "@/lib/contact";

const PrivacyPolicy = () => (
  <LegalPage title="Privacy Policy" updated="8 December 2026">
    <p>This explains what Vex (vexai.win) collects, why, and what you can do about it. Plain language, no tricks. Vex is run by an independent founder; "we" and "us" below means Vex.</p>

    <h2>What we collect</h2>
    <ul>
      <li><strong>Your idea and "who it's for"</strong>, when you run a verdict. We store them with the result so we can show it to you and, if you sign in, save it to your account.</li>
      <li><strong>Your email address</strong>, if you sign up, sign in with Google or ask for a sign-in link. We use it to sign you in and save your reports.</li>
      <li><strong>If you sign in with Google</strong>, Google shares your name, email address and profile picture with us. We use them only to create and show your account. We don't get your Google password or access to your Gmail, Drive, contacts or anything else.</li>
      <li><strong>A hashed version of your IP address</strong> and a random browser id, to limit free runs to 3 a day. We never store your raw IP address.</li>
      <li><strong>Anonymous usage events</strong> such as "idea submitted" or "share link copied", with a random browser id and the page path. These events never contain your idea, email or account id.</li>
      <li><strong>Your answer to "Would you pay this?"</strong> and any comment you add.</li>
      <li><strong>Your assumptions checklist</strong> and whether you turned on weekly check-in emails.</li>
    </ul>

    <h2>The waitlist</h2>
    <p>
      If you join the waitlist we store your email address, the optional idea you tell us you'd test first, and where you came
      from (the utm_source, utm_medium, utm_campaign and ref values on the link you followed). We also store a hashed version of
      your IP address for an hour to stop spam signups, and anonymous page events with no email or idea text. We use your email
      only to tell you when your spot opens.
    </p>

    <h2>Who processes it</h2>
    <ul>
      <li>Your idea text is sent to our AI provider (through the Lovable AI gateway) to produce the verdict and report.</li>
      <li>Short search queries derived from your idea are sent to our web search provider (Tavily) to find competitors, prices and regulations.</li>
      <li>Data is stored with our database provider (Lovable Cloud, built on Supabase).</li>
      <li>The website is served by Cloudflare, which processes technical request data such as IP address and browser type to deliver and protect the site.</li>
      <li>If you sign in with Google, Google handles that sign-in under its own privacy policy.</li>
      <li>If you turn on weekly check-ins, your email address is passed to our email delivery provider to send them.</li>
    </ul>
    <p>We don't sell or rent your data, we don't use your ideas to advertise to you, and we don't use them to train AI models. These providers may process data in countries other than yours, including the United States and the European Union, under their own safeguards.</p>

    <h2>Google user data</h2>
    <p>Vex's use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements. We use Google sign-in data only to sign you in, never for advertising, and we don't transfer it to anyone except as needed to run the service or as the law requires.</p>

    <h2>Sharing</h2>
    <p>Ideas are private by default. If you press Share, we create a public page that shows your verdict, score, one-line summary and the first 80 characters of your idea, plus a preview image of the same. The full report is never public. You can turn the link off at any time, which removes the page and its image.</p>

    <h2>How long we keep it</h2>
    <ul>
      <li>Saved ideas and reports: until you delete them or your account.</li>
      <li>Free runs you never sign in to claim: we plan to delete them after 30 days.</li>
      <li>Rate-limit counters: kept by day, with hashed keys only.</li>
      <li>Cached results for identical ideas: 24 hours.</li>
    </ul>

    <h2>Cookies and local storage</h2>
    <p>We use your browser's local storage to keep you signed in, remember results from free runs on this device, and hold a random id for anonymous analytics. If you decline in the cookie banner, the analytics id only lasts for your current session. The full list is in our <Link to="/cookies">Cookie Policy</Link>.</p>

    <h2>Why we're allowed to use it</h2>
    <p>Where laws such as the GDPR or UK GDPR apply, we rely on: performing our service for you (running verdicts, your account), your consent (optional analytics, weekly check-in emails, the waitlist), and our legitimate interest in keeping Vex secure and free of abuse (rate limits, hashed IPs).</p>

    <h2>Your choices</h2>
    <ul>
      <li>Delete any assumption or stop sharing any idea at any time.</li>
      <li>Use <strong>Delete my data</strong> on the My ideas page to permanently delete your account, ideas, reports, checklists and share links.</li>
      <li>Turn weekly check-ins off on the My ideas page or from the link in any check-in email.</li>
      <li>Ask us for a copy of your data, to correct it, or to delete it. Depending on where you live (for example the EU, UK or California) you also have the right to object, restrict processing, take your data elsewhere, and complain to your local data protection authority. We will reply within 30 days.</li>
    </ul>

    <h2>Security</h2>
    <p>Data is encrypted in transit (HTTPS) and access to the database is restricted. No system is perfectly secure; if we learn of a breach that affects you, we will tell you.</p>

    <h2>Children</h2>
    <p>Vex is not for children under 16 and we don't knowingly collect their data. If you think a child has given us data, contact us and we will delete it.</p>

    <h2>Changes</h2>
    <p>If we change this policy we will update the date at the top, and tell you on the site or by email if the change is significant.</p>

    <h2 id="contact">Contact</h2>
    <p>
      Questions or requests about your data, including deleting your waitlist signup: <a href={CONTACT_HREF}>{CONTACT_LABEL}</a>.
    </p>
  </LegalPage>
);

export default PrivacyPolicy;
