import { supabase } from "@/integrations/supabase/client";

const POST_AUTH_PATH_KEY = "vex-google-return-path";
const AUTH_CALLBACK_PATH = "/auth/callback";

/** Only allow paths on this site, including the report's unlock query string. */
export function safePostAuthPath(path: string | null | undefined, fallback = "/ideas") {
  if (!path) return fallback;
  try {
    const base = "https://vex.local";
    const url = new URL(path, base);
    if (url.origin !== base || !path.startsWith("/") || path.startsWith("//")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

function rememberPostAuthPath(path: string) {
  try {
    sessionStorage.setItem(POST_AUTH_PATH_KEY, safePostAuthPath(path));
  } catch {
    // The current page still completes popup sign-in when browser storage is unavailable.
  }
}

function forgetPostAuthPath() {
  try {
    sessionStorage.removeItem(POST_AUTH_PATH_KEY);
  } catch {
    // Nothing else to clear.
  }
}

export function consumePostAuthPath(fallback = "/ideas") {
  let path: string | null = null;
  try {
    path = sessionStorage.getItem(POST_AUTH_PATH_KEY);
    sessionStorage.removeItem(POST_AUTH_PATH_KEY);
  } catch {
    // Use the safe default when browser storage is unavailable.
  }
  return safePostAuthPath(path, fallback);
}

type GoogleSignInResult = { error: Error | null; redirected: boolean };

let inFlight: Promise<GoogleSignInResult> | null = null;

/**
 * Google sign-in goes straight through Supabase with Vex's own Google client
 * (Lovable's shared broker answered 403). The browser leaves for Google and
 * comes back to /auth/callback on the same site, which finishes the session.
 */
export function startGoogleSignIn(returnPath: string): Promise<GoogleSignInResult> {
  if (inFlight) return inFlight;

  rememberPostAuthPath(returnPath);
  const attempt: Promise<GoogleSignInResult> = supabase.auth
    .signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${AUTH_CALLBACK_PATH}` },
    })
    .then(({ error }) => ({ error: error ?? null, redirected: !error }));
  inFlight = attempt;

  void attempt
    .then((result) => {
      if (result.error) forgetPostAuthPath();
    })
    .catch(forgetPostAuthPath)
    .finally(() => {
      inFlight = null;
    });

  return attempt;
}

export function googleErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/popup was blocked/i.test(message)) {
    return "Your browser blocked the Google window. Allow pop-ups for this site, then try again.";
  }
  if (/cancelled|canceled/i.test(message)) {
    return "Google sign-in was cancelled. Please try again when you're ready.";
  }
  if (/timed out/i.test(message)) {
    return "Google sign-in timed out. Please try again.";
  }
  if (/state is invalid/i.test(message)) {
    return "That Google sign-in attempt expired. Please try again.";
  }
  if (/legacy_flow|new tab/i.test(message)) {
    return "Open Vex in a new browser tab, then try Google sign-in again.";
  }
  if (/no tokens received/i.test(message)) {
    return "Google didn't return a sign-in session. Please try again.";
  }
  return "Google sign-in didn't finish. Please try again or continue with email.";
}

export type CallbackFailure = { message: string; code: string };

/** The error Google or Supabase put in the return address, if any. */
function returnedError(href: string) {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const read = (key: string) => hash.get(key) ?? url.searchParams.get(key) ?? "";
  return { error: read("error"), code: read("error_code"), description: read("error_description") };
}

/**
 * Explains why the return page has no session. Text from the address is never
 * shown as is, because anyone can write a link with their own text in it.
 */
export function googleCallbackFailure(href: string, authError?: { name?: string; message?: string } | null): CallbackFailure {
  const returned = returnedError(href);

  if (returned.error || returned.code || returned.description) {
    if (returned.error === "access_denied" && !returned.code) {
      return { message: "Google sign-in was cancelled. Try again when you're ready.", code: "access_denied" };
    }
    if (/exchange external code/i.test(returned.description)) {
      return { message: "Google accepted your account, but Vex couldn't finish the sign-in. This is a problem on our side.", code: "google_exchange_failed" };
    }
    if (/database error/i.test(returned.description)) {
      return { message: "Google accepted your account, but Vex couldn't save it. This is a problem on our side.", code: "account_save_failed" };
    }
    if (/state/i.test(returned.code) || /state/i.test(returned.description)) {
      return { message: "That Google sign-in attempt expired. Please start again.", code: "state_expired" };
    }
    const code = returned.code || returned.error;
    return {
      message: "Google sign-in was refused. Please try again or use your email.",
      code: /^[a-z0-9_]{1,60}$/i.test(code) ? code : "unknown",
    };
  }

  if (authError) {
    if (authError.name === "AuthRetryableFetchError" || /failed to fetch|network|load failed/i.test(authError.message ?? "")) {
      return { message: "Vex couldn't be reached to finish signing you in. Check your connection and try again.", code: "network" };
    }
    return { message: "We couldn't confirm your Google sign-in. Please try again.", code: "session_rejected" };
  }

  return { message: "No sign-in details came back from Google. Please start again.", code: "no_session" };
}
