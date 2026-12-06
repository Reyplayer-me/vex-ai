import { useState } from "react";
import { BookmarkCheck, FileText, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleLogo } from "@/components/GoogleLogo";
import { supabase } from "@/integrations/supabase/client";
import { googleErrorMessage, startGoogleSignIn } from "@/lib/google-auth";
import { rememberEmail, VexApiError } from "@/lib/vex-api";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const TECH_KEY = (id: string) => `vex-technical-${id}`;

export const rememberTechnical = (id: string, technical: boolean) => {
  try {
    localStorage.setItem(TECH_KEY(id), technical ? "1" : "0");
  } catch {
    /* ignore */
  }
};
export const recallTechnical = (id: string): boolean | null => {
  try {
    const v = localStorage.getItem(TECH_KEY(id));
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
};

const INCLUDES = [
  "The full five-advisor boardroom debate and the board's decision",
  "A roadmap: Foundations → MVP → Launch → Iterate, with Speed / Cost / Learning / Scale focus",
  "A build plan and First Weekend Plan for your skill level",
  "A launch plan: first user, growth channel, week-1 and month-1 targets",
  "An assumptions checklist so you can track what you've tested",
];

interface Props {
  ideaId: string;
  claimToken: string | null;
  signedIn: boolean;
  generating: boolean;
  error: string | null;
  onGenerate: (technical: boolean) => void;
}

// The full report opens straight away: signed-in owners and anonymous visitors
// holding the run's claim token can both generate it. Signing in is only offered
// afterwards, to save the report (SaveReport).
export const UnlockReport = ({ ideaId, claimToken, signedIn, generating, error, onGenerate }: Props) => {
  const [technical, setTechnical] = useState<boolean | null>(recallTechnical(ideaId));
  const canGenerate = signedIn || !!claimToken;

  const chooseTechnical = (v: boolean) => {
    setTechnical(v);
    rememberTechnical(ideaId, v);
  };

  return (
    <section className="rounded-xl border border-cta/40 bg-card/70 p-5" aria-labelledby="unlock-heading">
      <h2 id="unlock-heading" className="mb-1 font-sans text-lg font-semibold text-foreground">
        <FileText className="mr-2 inline h-4 w-4 align-[-2px] text-cta" aria-hidden />
        Get the full report <span className="whitespace-nowrap text-sm font-normal text-muted-foreground">(free, no signup)</span>
      </h2>
      <ul className="mb-5 mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {INCLUDES.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>

      <fieldset className="mb-5">
        <legend className="mb-2 text-sm font-medium text-foreground">Do you write code?</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { v: true, label: "Yes, I code" },
            { v: false, label: "No, I don't" },
          ].map((o) => (
            <Button
              key={o.label}
              type="button"
              variant="outline"
              aria-pressed={technical === o.v}
              onClick={() => chooseTechnical(o.v)}
              className={cn("h-12", technical === o.v && "border-cta bg-cta/10")}
            >
              {o.label}
            </Button>
          ))}
        </div>
      </fieldset>

      {canGenerate ? (
        <>
          <Button
            variant="cta"
            size="xl"
            className="w-full font-semibold"
            disabled={technical === null || generating}
            onClick={() => technical !== null && onGenerate(technical)}
          >
            {generating ? (
              <>
                <Loader2 className="animate-spin" aria-hidden /> The board is writing your report (about a minute)...
              </>
            ) : (
              "Get my full report"
            )}
          </Button>
          {technical === null && <p className="mt-2 text-xs text-muted-foreground">Answer the coding question first so the build plan fits you.</p>}
          {error && (
            <p role="alert" className="mt-3 text-sm text-verdict-kill">
              {error}
            </p>
          )}
        </>
      ) : (
        <SignInForm ideaId={ideaId} claimToken={claimToken} disabled={technical === null} unlock />
      )}
    </section>
  );
};

/** Shown under a report read without an account: sign in to keep it and track the plan. */
export const SaveReport = ({ ideaId, claimToken }: { ideaId: string; claimToken: string | null }) => (
  <section className="rounded-xl border border-border bg-card/70 p-5" aria-labelledby="save-heading">
    <h2 id="save-heading" className="mb-1 font-sans text-lg font-semibold text-foreground">
      <BookmarkCheck className="mr-2 inline h-4 w-4 align-[-2px] text-cta" aria-hidden />
      Save this report <span className="text-sm font-normal text-muted-foreground">(optional)</span>
    </h2>
    <p className="mb-4 text-sm text-muted-foreground">
      Right now it's saved only in this browser. Sign in to keep it on any device and tick off assumptions as you test them.
    </p>
    <SignInForm ideaId={ideaId} claimToken={claimToken} />
  </section>
);

const SignInForm = ({ ideaId, claimToken, disabled = false, unlock = false }: { ideaId: string; claimToken: string | null; disabled?: boolean; unlock?: boolean }) => {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [googlePending, setGooglePending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const returnPath = unlock ? `/idea/${ideaId}?unlock=1` : `/idea/${ideaId}`;
  const redirect = `${window.location.origin}${returnPath}`;

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setFormError("Enter a valid email address.");
      return;
    }
    setFormError(null);
    setState("sending");
    try {
      if (claimToken) await rememberEmail(ideaId, claimToken, trimmed);
      const { error: otpError } = await supabase.auth.signInWithOtp({ email: trimmed, options: { emailRedirectTo: redirect } });
      if (otpError) throw otpError;
      track("email_submitted");
      setState("sent");
    } catch (err) {
      setFormError(
        err instanceof VexApiError
          ? err.message
          : /rate|seconds/i.test((err as Error)?.message ?? "")
            ? "We just sent a link. Wait a minute before asking for another."
            : "We couldn't send the email. Please try again.",
      );
      setState("idle");
    }
  };

  const google = async () => {
    setFormError(null);
    setGooglePending(true);
    try {
      try { track("email_submitted"); } catch { /* Analytics must never block sign-in. */ }
      const result = await startGoogleSignIn(returnPath);
      if (result.error) setFormError(googleErrorMessage(result.error));
    } catch (error) {
      setFormError(googleErrorMessage(error));
    } finally {
      setGooglePending(false);
    }
  };

  if (state === "sent") {
    return (
      <p className="rounded-lg bg-muted p-4 text-sm text-foreground" role="status">
        Check your inbox for a sign-in link from Vex. Open it to save this report to your account. It works on any device.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <Button variant="google" size="lg" className="w-full" onClick={google} disabled={disabled || googlePending}>
        {googlePending ? <Loader2 className="animate-spin" aria-hidden /> : <GoogleLogo />}
        {googlePending ? "Waiting for Google…" : "Continue with Google"}
      </Button>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <form onSubmit={sendLink} className="space-y-2">
        <Label htmlFor={`email-${ideaId}`} className="sr-only">
          Email
        </Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id={`email-${ideaId}`}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 pl-10 text-base"
          />
        </div>
        <Button type="submit" variant="cta" size="lg" className="w-full font-semibold" disabled={disabled || state === "sending"}>
          {state === "sending" ? "Sending..." : "Email me a sign-in link"}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">We use your email only to save your reports and sign you in. No spam.</p>
      {formError && (
        <p role="alert" className="text-sm text-verdict-kill">
          {formError}
        </p>
      )}
    </div>
  );
};
