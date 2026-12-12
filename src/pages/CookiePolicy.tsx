import { Link } from "react-router-dom";
import { LegalPage } from "@/components/landing/LegalPage";
import { openCookieSettings } from "@/components/CookieConsent";
import { CONTACT_HREF, CONTACT_LABEL } from "@/lib/contact";

const rows: [string, string, string, string][] = [
  ["Sign-in session (sb-…-auth-token)", "Essential", "Keeps you signed in.", "Until you sign out"],
  ["vex-cookie-consent", "Essential", "Remembers your choice in the cookie banner.", "Until you clear it"],
  ["vex-runs", "Essential", "Remembers results of free runs on this device so you can open them again.", "Until you clear it or delete your data"],
  ["vex-technical-…, vex-stage-…", "Essential", "Remembers the stage you picked for a report (just an idea, building or live) and whether you write code.", "Until you clear it"],
  ["vex-google-return-path", "Essential", "Sends you back to the right page after Google sign-in.", "This browser tab only"],
  ["vex-visitor-id, vex-first-seen, vex-return-7d-sent", "Analytics", "A random id and dates used to count visits and returning visitors anonymously. Never linked to your idea, email or account.", "Until you clear it; this tab only if you chose Essential only"],
];

const CookiePolicy = () => (
  <LegalPage title="Cookie Policy" updated="8 December 2026">
    <p>
      Vex does not use advertising or tracking cookies, and no third-party ad or social scripts run on the site. We use your
      browser's local storage and session storage, which work like cookies, for the items below.
    </p>

    <h2>What we store on your device</h2>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm text-muted-foreground">
        <thead className="text-foreground">
          <tr>
            <th className="py-2 pr-4 font-semibold">Name</th>
            <th className="py-2 pr-4 font-semibold">Type</th>
            <th className="py-2 pr-4 font-semibold">Why</th>
            <th className="py-2 font-semibold">How long</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, type, why, howLong]) => (
            <tr key={name} className="border-t border-border/50 align-top">
              <td className="py-2 pr-4 font-mono text-xs">{name}</td>
              <td className="py-2 pr-4">{type}</td>
              <td className="py-2 pr-4">{why}</td>
              <td className="py-2">{howLong}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <h2>Essential vs analytics</h2>
    <p>
      Essential items are needed for the site to work, so they don't need your consent. Analytics items are optional. If you
      choose <strong>Essential only</strong>, the analytics id lasts only for the current tab and no return-visit event is sent.
    </p>

    <h2>Our hosting and sign-in providers</h2>
    <p>
      Our hosting provider (Cloudflare) may set a short-lived security cookie to protect the site from abuse. If you sign in
      with Google, Google sets its own cookies on its sign-in pages under Google's policies.
    </p>

    <h2>Changing your choice</h2>
    <p>
      <button type="button" onClick={openCookieSettings} className="text-purple-glow underline">
        Open cookie settings
      </button>{" "}
      at any time, or clear this site's data in your browser settings. Clearing it also signs you out and forgets free runs saved on
      this device.
    </p>

    <h2>More</h2>
    <p>
      See our <Link to="/privacy">Privacy Policy</Link> for how we handle personal data. Questions: <a href={CONTACT_HREF}>{CONTACT_LABEL}</a>.
    </p>
  </LegalPage>
);

export default CookiePolicy;
