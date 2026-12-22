import { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Mail, Lock, ArrowRight, Eye, EyeOff, CheckCircle } from "lucide-react";
import { z } from "zod";
import vexWordmark from "@/assets/vex-wordmark.png";
import { googleErrorMessage, startGoogleSignIn } from "@/lib/google-auth";
import { GoogleLogo } from "@/components/GoogleLogo";
import { authSchema } from "@/lib/auth-validation";


const Auth = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const mode = searchParams.get("mode") || "signup";
  const isLogin = mode === "login";
  // Only same-site paths, never a full URL.
  const nextParam = searchParams.get("next");
  const next = nextParam && /^\/[a-z0-9/_-]*$/i.test(nextParam) ? nextParam : "/ideas";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (session?.user) {
          navigate(next, { replace: true });
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        navigate(next, { replace: true });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, next]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validation = authSchema.safeParse({ email, password });
    if (!validation.success) {
      toast({
        title: "Validation Error",
        description: validation.error.issues[0].message,
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          if (error.message.includes("Email not confirmed")) {
            toast({
              title: "Email not verified",
              description: "Click the link we emailed you first. Check your spam folder too.",
              variant: "destructive",
            });
          } else if (error.message.includes("Invalid login credentials")) {
            toast({
              title: "Invalid credentials",
              description: "The email or password you entered is incorrect.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Login failed",
                description: "We couldn't sign you in. Please try again shortly.",
              variant: "destructive",
            });
          }
          return;
        }

        toast({
          title: "Welcome back!",
          description: "Redirecting to your workspace...",
        });
      } else {
        const redirectUrl = `${window.location.origin}/auth?mode=login&next=${encodeURIComponent(next)}`;

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirectUrl,
          },
        });

        if (error) {
          if (error.code === "user_already_exists" || error.message.includes("already registered")) {
            toast({
              title: "Account exists",
              description: "This email is already registered. Try logging in instead.",
              variant: "destructive",
            });
          } else if (error.code === "weak_password") {
            toast({
              title: "Pick a different password",
              description: "Please use at least 6 characters.",
              variant: "destructive",
            });
          } else if (error.code === "email_address_invalid") {
            toast({
              title: "Check your email",
              description: "That email address can't be used. Please check it or try another one.",
              variant: "destructive",
            });
          } else if (error.status === 429) {
            toast({
              title: "Too many tries",
              description: "Please wait a minute and try again.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Signup failed",
              description: "We couldn't create your account. Please try again shortly.",
              variant: "destructive",
            });
          }
          return;
        }

        // Check if user already exists (Supabase returns user with empty identities array)
        if (data?.user?.identities?.length === 0) {
          toast({
            title: "Account exists",
            description: "This email is already registered. Try logging in instead.",
            variant: "destructive",
          });
          return;
        }

        // Email confirmation is off, so signup returns a session and the auth
        // listener above takes the user straight in. No email is sent.
        if (data?.session) {
          toast({ title: "Account created", description: "You're signed in." });
          return;
        }

        setVerificationSent(true);
        toast({
          title: "Verification email sent!",
          description: "Please check your inbox and click the verification link.",
        });
      }
    } catch {
      toast({
        title: "An error occurred",
        description: "Please try again later. Your details have not been lost.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth?mode=login&next=${encodeURIComponent(next)}` },
    });
    setResending(false);
    toast(
      error
        ? { title: "Couldn't resend yet", description: "Please wait a minute and try again.", variant: "destructive" }
        : { title: "Email sent again", description: "Check your inbox and spam folder." },
    );
  };

  if (verificationSent) {
    return (
      <div className="flex min-h-screen flex-col bg-background relative overflow-hidden">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full bg-purple/10 blur-3xl" />
        </div>

        <header className="relative z-10 border-b border-border/50">
          <div className="container mx-auto flex h-16 items-center px-6">
            <Link to="/" className="flex items-center gap-2 group">
              <img
                src={vexWordmark}
                alt="Vex"
                className="h-6 w-auto transition-transform duration-300 group-hover:scale-105"
              />
            </Link>
          </div>
        </header>

        <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm text-center opacity-0 animate-fade-in">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <CheckCircle className="h-8 w-8 text-primary" />
            </div>
            <h1 className="mb-2 text-2xl font-semibold text-foreground">
              Check your email
            </h1>
            <p className="mb-6 text-muted-foreground">
              We've sent a verification link to <span className="font-medium text-foreground">{email}</span>. 
              Click the link to verify your account and get started. It can take a minute, and it may land in spam.
            </p>
            <div className="space-y-3">
              <Button className="w-full" onClick={resendVerification} disabled={resending}>
                {resending ? "Sending..." : "Resend email"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setVerificationSent(false)}
              >
                Use a different email
              </Button>
              <Button
                variant="ghost"
                className="w-full text-muted-foreground"
                onClick={() => {
                  setVerificationSent(false);
                  setPassword("");
                  navigate(`/auth?mode=login&next=${encodeURIComponent(next)}`);
                }}
              >
                Back to login
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full bg-purple/10 blur-3xl" />
      </div>

      <header className="relative z-10 border-b border-border/50">
        <div className="container mx-auto flex h-16 items-center px-6">
          <Link to="/" className="flex items-center gap-2 group">
            <img
              src={vexWordmark}
              alt="Vex"
              className="h-6 w-auto transition-transform duration-300 group-hover:scale-105"
            />
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm opacity-0 animate-fade-in">
          <div className="mb-8 text-center">
            <h1 className="mb-2 text-2xl font-semibold text-foreground">
              {isLogin ? "Welcome back" : "Create your account"}
            </h1>
            <p className="text-muted-foreground">
              {isLogin
                ? "Sign in to see your saved ideas"
                : "Save your ideas and run more of them, free during beta"}
            </p>
          </div>

          <Button variant="google" size="lg" className="mb-6 w-full px-3 text-sm" disabled={loading} onClick={async () => {
            setLoading(true);
            try {
              const result = await startGoogleSignIn(next);
              if (result.error) toast({ title: "Google sign-in didn't finish", description: googleErrorMessage(result.error), variant: "destructive" });
            } catch (error) { toast({ title: "Google sign-in didn't finish", description: googleErrorMessage(error), variant: "destructive" }); }
            finally { setLoading(false); }
          }}><GoogleLogo />Continue with Google</Button>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 pl-10 text-base transition-all duration-300 focus:border-purple focus:ring-purple"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 pl-10 pr-12 text-base transition-all duration-300 focus:border-purple focus:ring-purple"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {!isLogin && (
                <p className="text-xs text-muted-foreground">At least 6 characters.</p>
              )}
            </div>

            <Button
              type="submit"
              variant="cta"
              className="w-full"
              size="lg"
              disabled={loading}
            >
              {loading ? (
                "Loading..."
              ) : (
                <>
                  {isLogin ? "Sign In" : "Create Account"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            By continuing you agree to our{" "}
            <Link to="/terms" className="underline underline-offset-4 hover:text-foreground">Terms</Link> and{" "}
            <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">Privacy Policy</Link>.
          </p>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isLogin ? "Don't have an account? " : "Already have an account? "}
            <Link
              to={`/auth?mode=${isLogin ? "signup" : "login"}`}
              className="font-medium text-purple underline-offset-4 hover:underline transition-colors"
            >
              {isLogin ? "Sign up" : "Sign in"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Auth;
