// src/pages/AuthPage.jsx
import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { MonoEyebrow } from "../components/guide/MonoEyebrow";
import { Button } from "../components/ui/button";
import { Loader2, Eye, EyeOff } from "lucide-react";

function GitHubIcon({ className = "w-4 h-4" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

export function AuthPage({
  initialMode = "signin",
  nextUrl = "/contribute",
  onNavigate,
}) {
  const { signIn, register, signInWithGithub, isOAuthAvailable } = useAuth();
  const [isRegister, setIsRegister] = useState(initialMode === "signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthSubmitting, setOauthSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      if (isRegister) {
        if (!name.trim()) throw new Error("Full name is required.");
        await register(name.trim(), email.trim(), password);
      } else {
        await signIn(email.trim(), password);
      }
      onNavigate(nextUrl || "/contribute");
    } catch (err) {
      setErrorMsg(err.detail || err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  // Synchronous click handler preserves user gesture for OAuth popup (Safari requirement)
  const handleGithubSignIn = () => {
    setErrorMsg("");
    setOauthSubmitting(true);
    signInWithGithub()
      .then(() => {
        onNavigate(nextUrl || "/contribute");
      })
      .catch((err) => {
        setErrorMsg(
          err?.response?.message ||
            err?.message ||
            "GitHub authentication failed",
        );
      })
      .finally(() => {
        setOauthSubmitting(false);
      });
  };

  const busy = submitting || oauthSubmitting;

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-10">
      <div className="w-full max-w-[400px] bg-card/70 border border-border/80 rounded-lg p-6 sm:p-10 space-y-6">
        <div>
          <MonoEyebrow className="mb-2">
            {isRegister ? "JOIN THE CURATION" : "NOTEBOOK ACCESS"}
          </MonoEyebrow>
          <h2 className="font-display text-[28px] sm:text-[32px] text-foreground tracking-tight">
            {isRegister ? "Begin your entries." : "Open your notebook"}
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground mt-1">
            {isRegister
              ? "CONTRIBUTIONS ARE SIGNED WITH YOUR NAME"
              : "ENTER YOUR CREDENTIALS TO FILE ENTRIES"}
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded font-mono text-[11px] text-red-600">
            {errorMsg}
          </div>
        )}

        {isOAuthAvailable && (
          <div className="space-y-4">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={handleGithubSignIn}
              className="w-full flex items-center justify-center gap-2.5"
            >
              {oauthSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <GitHubIcon className="w-4 h-4" />
              )}
              <span>
                {oauthSubmitting
                  ? "Connecting to GitHub..."
                  : "Continue with GitHub"}
              </span>
            </Button>

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-border/80" />
              <span className="mx-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                OR WITH EMAIL
              </span>
              <div className="flex-grow border-t border-border/80" />
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label
                htmlFor="name"
                className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1"
              >
                FULL NAME
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ada Lovelace"
                className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1"
            >
              EMAIL
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={100}
              autoComplete={isRegister ? "email" : "username"}
              spellCheck="false"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ada@fieldguide.dev"
              className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1"
            >
              PASSWORD
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                maxLength={100}
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-10 pl-3 pr-10 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              disabled={busy}
              className="w-full"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  <span>Processing...</span>
                </>
              ) : (
                <span>{isRegister ? "Create Account" : "Open Notebook"}</span>
              )}
            </Button>
          </div>
        </form>

        <div className="pt-2 border-t border-border/80 text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setErrorMsg("");
            }}
            className="font-mono text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            {isRegister
              ? "ALREADY HAVE A NOTEBOOK? SIGN IN"
              : "NEW TO THE GUIDE? CREATE AN ACCOUNT"}
          </button>
        </div>
      </div>
    </div>
  );
}
