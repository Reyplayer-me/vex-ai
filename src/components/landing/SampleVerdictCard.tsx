import { VerdictStamp } from "@/components/verdict/VerdictResult";

// A real run, copied from the published sample on /sample (generated 19 Nov 2026). Don't edit the wording.
const SAMPLE = {
  idea: "A simple app for small landlords where tenants report repairs with photos, the landlord assigns a tradesperson, and every job and cost is logged for tax time.",
  score: "4.8",
  question:
    "Why will a landlord pay for a standalone maintenance app when all-in-one platforms like Stessa and RentRedi bundle maintenance tracking with rent collection and bookkeeping for free or flat rates?",
  rivals: ["Stessa", "RentRedi", "Hemlane"],
};

const SampleVerdictCard = () => (
  <section aria-labelledby="sample-verdict" className="mb-6 rounded-xl border border-verdict-pivot/60 bg-card/70 p-4 text-left backdrop-blur-sm sm:p-5">
    <h2 id="sample-verdict" className="mb-3 font-sans text-xs text-muted-foreground">
      A real verdict on a sample idea, 19 Nov 2026
    </h2>
    <p className="mb-4 text-sm text-muted-foreground">“{SAMPLE.idea}”</p>
    <div className="mb-3 flex items-center gap-4">
      <VerdictStamp verdict="PIVOT" size="sm" />
      <p className="font-orbitron text-2xl font-extrabold tabular-nums text-foreground">
        {SAMPLE.score}
        <span className="text-sm text-muted-foreground">/10</span>
      </p>
    </div>
    <p className="mb-3 text-sm text-foreground">
      <span className="font-semibold">The question to answer: </span>
      {SAMPLE.question}
    </p>
    <p className="text-sm text-muted-foreground">Rivals it found: {SAMPLE.rivals.join(", ")}</p>
  </section>
);

export default SampleVerdictCard;
