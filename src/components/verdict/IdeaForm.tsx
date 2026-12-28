import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { RunProgress } from "./RunProgress";
import { runQuickVerdict, saveLocalRun, VexApiError, type RunStage } from "@/lib/vex-api";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import type { FounderStage } from "@/types/verdict";
import { rememberScoredStage, rememberStage } from "./UnlockReport";

const MAX_IDEA = 1500;
const MAX_AUDIENCE = 200;

// Where the founder is, so the board judges a live product on growth, not on whether to build it.
const FOUNDER_STAGES: { v: FounderStage; label: string }[] = [
  { v: "live", label: "Already live" },
  { v: "building", label: "Building it" },
  { v: "idea", label: "Just an idea" },
];

// The form speaks to where they are. Live comes first: founders with a launched product are who Vex is for.
const STAGE_COPY: Record<FounderStage, { label: string; placeholder: string; audience: string; button: string }> = {
  live: {
    label: "What does your product do?",
    placeholder: "e.g. An invoicing app for freelancers that chases late payments by email. Launched in October, 40 users, 3 paying $9 a month.",
    audience: "e.g. freelance designers",
    button: "Check my product (free, no signup)",
  },
  building: {
    label: "What are you building?",
    placeholder: "e.g. An app that matches dog owners in the same building so they can share walks and sitting.",
    audience: "e.g. busy renters in big cities",
    button: "Check what I'm building (free, no signup)",
  },
  idea: {
    label: "Your startup idea",
    placeholder: "e.g. An app that matches dog owners in the same building so they can share walks and sitting.",
    audience: "e.g. busy renters in big cities",
    button: "Test my idea (free, no signup)",
  },
};

// One-click examples, so a visitor can see a real verdict without having an idea ready.
const EXAMPLES = [
  { label: "Meal plans for students", idea: "An app that plans cheap weekly meals for university students using this week's local supermarket deals, with a shopping list and 20-minute recipes.", audience: "university students on a budget" },
  { label: "Repairs app for landlords", idea: "A simple app for small landlords where tenants report repairs with photos, the landlord assigns a tradesperson, and every job and cost is logged for tax time.", audience: "landlords with 1 to 10 rental units" },
  { label: "Dog-walking marketplace", idea: "A marketplace app where dog owners book vetted local dog walkers by the hour, with GPS-tracked walks, photo updates and in-app payment.", audience: "busy dog owners in cities" },
];

export const IdeaForm = () => {
  const navigate = useNavigate();
  const [idea, setIdea] = useState("");
  const [audience, setAudience] = useState("");
  const [founderStage, setFounderStage] = useState<FounderStage>("live");
  const [stage, setStage] = useState<RunStage | null>(null);
  const [error, setError] = useState<{ message: string; code: string } | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // An unchanged example (e.g. a retry after an error) still counts as an example.
    await run(idea, audience, founderStage, EXAMPLES.some((ex) => ex.idea === idea.trim()));
  };

  const tryExample = async (ex: (typeof EXAMPLES)[number]) => {
    setIdea(ex.idea);
    setAudience(ex.audience);
    setFounderStage("idea");
    await run(ex.idea, ex.audience, "idea", true);
  };

  const run = async (ideaText: string, audienceText: string, stageChoice: FounderStage = founderStage, isExample = false) => {
    const trimmed = ideaText.trim();
    if (trimmed.length < 15) {
      setError({ code: "invalid_input", message: "Give us a bit more: what it does and who it's for." });
      return;
    }
    setError(null);
    setStage("screening");
    // Examples are counted apart, so idea_submitted stays "ran their own idea".
    track(isExample ? "example_submitted" : "idea_submitted");
    try {
      const aud = audienceText.trim();
      const result = await runQuickVerdict(trimmed, aud, stageChoice, setStage);
      rememberScoredStage(result.id, stageChoice);
      rememberStage(result.id, stageChoice); // preselects the same answer when they open the full report
      if (result.claimToken) saveLocalRun({ ...result, idea: trimmed, audience: aud });
      navigate(`/idea/${result.id}`, { state: { run: { ...result, idea: trimmed, audience: aud } } });
    } catch (err) {
      const e = err instanceof VexApiError ? err : new VexApiError("internal", "Something went wrong on our side. Please try again.");
      setError({ code: e.code, message: e.message });
      setStage(null);
    }
  };

  if (stage) return <RunProgress stage={stage} />;

  const copy = STAGE_COPY[founderStage];

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card/70 p-4 text-left backdrop-blur-sm sm:p-5">
      <fieldset>
        <legend className="mb-2 block text-sm text-foreground">Where are you with it?</legend>
        <div className="grid grid-cols-3 gap-2">
          {FOUNDER_STAGES.map((o) => (
            <Button
              key={o.v}
              type="button"
              variant="outline"
              aria-pressed={founderStage === o.v}
              onClick={() => setFounderStage(o.v)}
              className={cn("h-11 px-2 text-sm", founderStage === o.v && "border-cta bg-cta/10")}
            >
              {o.label}
            </Button>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor="idea" className="mb-2 block text-sm text-foreground">
          {copy.label}
        </Label>
        <Textarea
          id="idea"
          value={idea}
          onChange={(e) => setIdea(e.target.value.slice(0, MAX_IDEA))}
          placeholder={copy.placeholder}
          rows={4}
          maxLength={MAX_IDEA}
          className="min-h-[120px] resize-y bg-background/60 text-base"
          aria-describedby="idea-count"
          required
        />
        <p id="idea-count" className="mt-1 text-right text-xs text-muted-foreground">
          {idea.length}/{MAX_IDEA}
        </p>
      </div>
      <div>
        <Label htmlFor="audience" className="mb-2 block text-sm text-foreground">
          Who is it for? <span className="text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="audience"
          value={audience}
          onChange={(e) => setAudience(e.target.value.slice(0, MAX_AUDIENCE))}
          placeholder={copy.audience}
          maxLength={MAX_AUDIENCE}
          className="h-12 bg-background/60 text-base"
        />
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-verdict-kill/40 bg-verdict-kill/10 p-3 text-sm text-foreground">
          {error.message}
          {error.code === "rate_limited" && !signedIn && (
            <Link to="/auth?mode=signup" className="mt-2 block font-semibold text-cta underline underline-offset-4">
              Sign up free for more runs
            </Link>
          )}
        </div>
      )}

      <Button type="submit" variant="cta" size="xl" className="w-full whitespace-normal px-4 text-base font-semibold">
        {copy.button}
        <ArrowRight aria-hidden />
      </Button>
      <p className="flex items-start justify-center gap-2 text-center text-sm text-foreground/85">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-cta" aria-hidden />
        <span>
          What you write stays private. We save it so you can reopen your report, it's never public unless you press Share, and we don't sell it or use it to train AI.{" "}
          <Link to="/privacy" className="whitespace-nowrap font-medium text-cta underline underline-offset-4">
            How we handle ideas
          </Link>
        </span>
      </p>
      <div className="text-center">
        <p className="mb-2 text-xs text-muted-foreground">Just looking? See the board judge one in about a minute:</p>
        <div className="flex flex-wrap justify-center gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => tryExample(ex)}
              className="rounded-full border border-border bg-background/60 px-3 py-1.5 text-xs text-foreground transition-colors hover:border-cta hover:text-cta"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
};
