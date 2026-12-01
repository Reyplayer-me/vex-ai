import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { consumePostAuthPath } from "@/lib/google-auth";

/** Public return page for full-page OAuth redirects. */
const AuthCallback = () => {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let finished = false;

    const finish = (hasSession: boolean) => {
      if (finished || !hasSession) return;
      finished = true;
      navigate(consumePostAuthPath(), { replace: true });
    };

    const fail = (message: string) => {
      if (finished) return;
      finished = true;
      setError(message);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      finish(!!session?.user);
    });

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) fail("We couldn't confirm your Google sign-in. Please try again.");
      else finish(!!data.session?.user);
    }).catch(() => {
      fail("We couldn't confirm your Google sign-in. Please try again.");
    });

    const timeout = window.setTimeout(() => {
      fail("Google sign-in took too long to confirm. Please try again.");
    }, 15000);

    return () => {
      window.clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm text-center">
        {error ? (
          <>
            <h1 className="mb-3 text-2xl font-semibold text-foreground">Google sign-in didn't finish</h1>
            <p role="alert" className="mb-6 text-sm text-muted-foreground">{error}</p>
            <div className="flex flex-col gap-3">
              <Button asChild variant="cta" size="lg">
                <Link to="/auth?mode=login">Try again</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/">Back to Vex</Link>
              </Button>
            </div>
          </>
        ) : (
          <div role="status" className="flex flex-col items-center gap-4 text-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-purple" aria-hidden />
            <p>Finishing Google sign-in…</p>
          </div>
        )}
      </div>
    </main>
  );
};

export default AuthCallback;
