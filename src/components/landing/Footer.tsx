import { Link } from "react-router-dom";
import vexWordmark from "@/assets/vex-wordmark.png";

import { openCookieSettings } from "@/components/CookieConsent";
import { CONTACT_HREF, CONTACT_LABEL } from "@/lib/contact";

const Footer = () => {
  return (
    <footer className="relative border-t border-border/50 px-4 py-10 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 text-center sm:flex-row sm:justify-between sm:text-left">
        <div>
          <img src={vexWordmark} alt="Vex" className="mx-auto h-6 w-auto sm:mx-0" />
          <p className="mt-2 text-sm text-muted-foreground">The AI board that tells you whether to build your idea or kill it.</p>
        </div>
        <nav className="flex flex-wrap justify-center gap-x-2 gap-y-1" aria-label="Footer">
          <a href="/guides/" className="inline-flex min-h-[44px] items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Guides
          </a>
          <Link to="/privacy" className="inline-flex min-h-[44px] items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Privacy
          </Link>
          <Link to="/terms" className="inline-flex min-h-[44px] items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Terms
          </Link>
          <Link to="/cookies" className="inline-flex min-h-[44px] items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Cookies
          </Link>
          <button type="button" onClick={openCookieSettings} className="inline-flex min-h-[44px] items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Cookie settings
          </button>
          <a href={CONTACT_HREF} title={CONTACT_LABEL} className="inline-flex min-h-[44px] items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Contact
          </a>
        </nav>
      </div>
      <div className="mt-6 flex justify-center">
        <a href="https://fazier.com/" target="_blank" rel="noopener">
          <img src="https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=launched&theme=dark" width={120} alt="Fazier badge" loading="lazy" />
        </a>
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Vex. Structured opinions, not guarantees.</p>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Also by the maker of Vex:{" "}
        <a href="https://assetscope.trade/" target="_blank" rel="noopener" className="underline underline-offset-4 hover:text-foreground">
          AssetScope
        </a>
        , see the real risk in your stocks and crypto.
      </p>
    </footer>
  );
};

export default Footer;
