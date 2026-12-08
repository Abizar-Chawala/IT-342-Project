import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LanternLoader } from "@/components/LanternLoader";
import { IngredientSearch } from "@/components/IngredientSearch";
import { MfaSettings } from "@/components/MfaSettings";
import { api } from "@/lib/api";
import { endDemoSession, isDemoSession, startDemoSession } from "@/lib/demo-auth";

interface AccountUser {
  id: string;
  email: string;
  mfaEnabled?: boolean;
}

interface SavedProfile {
  displayName: string | null;
  restrictions: string[];
  alsoAvoid: string | null;
  likes: string | null;
  dislikes: string | null;
  cuisines: string | null;
  budget: string | number | null;
}

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account — Thyme" },
      {
        name: "description",
        content: "Sign in to Thyme and tell us your restrictions, tastes, and budget.",
      },
      { property: "og:title", content: "Account — Thyme" },
      {
        property: "og:description",
        content: "Sign in to Thyme and tell us your restrictions, tastes, and budget.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountPage,
});

const RESTRICTIONS = [
  "vegetarian",
  "vegan",
  "gluten free",
  "dairy free",
  "halal",
  "peanut",
  "tree nut",
  "egg",
  "shellfish",
  "soy",
  "fish",
];

interface ProfileForm {
  display_name: string;
  restrictions: string[];
  also_avoid: string;
  likes: string;
  dislikes: string;
  cuisines: string;
  budget: string;
}

const EMPTY_FORM: ProfileForm = {
  display_name: "",
  restrictions: [],
  also_avoid: "",
  likes: "",
  dislikes: "",
  cuisines: "",
  budget: "",
};

function AccountPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  function continueInDemoMode() {
    startDemoSession();
    void navigate({ to: "/search" });
  }

  useEffect(() => {
    if (isDemoSession()) {
      setDemoMode(true);
      setChecking(false);
      return;
    }

    let cancelled = false;
    async function checkSession() {
      try {
        const { user } = await api<{ user: AccountUser | null }>("/api/auth/session");
        if (!cancelled) setUser(user);
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setSessionError("Couldn't verify your session. Check your connection and try again.");
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    void checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  if (checking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <LanternLoader label="Opening the gate…" />
        {import.meta.env.DEV && <LocalDemoAccess onContinue={continueInDemoMode} />}
      </div>
    );
  }

  if (sessionError && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <p role="alert" className="text-sm text-destructive">
          {sessionError}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 rounded-xl px-5 py-2.5 text-sm font-semibold"
          style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
        >
          Try again
        </button>
        {import.meta.env.DEV && <LocalDemoAccess onContinue={continueInDemoMode} />}
      </div>
    );
  }

  return demoMode ? (
    <DemoPanel
      onContinue={() => navigate({ to: "/search" })}
      onSignedOut={() => setDemoMode(false)}
    />
  ) : user ? (
    <ProfilePanel
      user={user}
      onSignedOut={() => {
        setUser(null);
        void navigate({ to: "/account" });
      }}
    />
  ) : (
    <AuthPanel onContinueInDemo={continueInDemoMode} />
  );
}

/* ---------------- Sign in / Sign up ---------------- */

function AuthPanel({ onContinueInDemo }: { onContinueInDemo: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Password accepted, authenticator code still needed. */
  const [needsCode, setNeedsCode] = useState(false);

  if (needsCode) {
    return (
      <MfaChallenge
        onRestart={(message) => {
          setNeedsCode(false);
          setPassword("");
          setNotice(message);
        }}
      />
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signup") {
        await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        window.location.reload();
      } else {
        const result = await api<{ mfaRequired?: boolean }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        if (result.mfaRequired) {
          setNeedsCode(true);
          return;
        }
        window.location.reload();
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong. Try again.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div
        className="rounded-2xl p-6 shadow-lg"
        style={{ background: "var(--card)", color: "var(--card-foreground)" }}
      >
        <h1 className="font-display text-3xl font-bold">
          {mode === "signin" ? "Welcome back" : "Join the grove"}
        </h1>
        <p className="mt-1 text-sm text-ink/60">
          {mode === "signin"
            ? "Sign in to your pantry."
            : "Create an account with email and password."}
        </p>

        <div className="mt-5 flex gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            onClick={() => setMode("signin")}
            className="rounded-full px-4 py-1.5 text-sm font-medium"
            style={
              mode === "signin"
                ? { background: "var(--gold)", color: "var(--forest-dark)" }
                : { background: "var(--parchment-dark)", color: "var(--ink)" }
            }
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => setMode("signup")}
            className="rounded-full px-4 py-1.5 text-sm font-medium"
            style={
              mode === "signup"
                ? { background: "var(--gold)", color: "var(--forest-dark)" }
                : { background: "var(--parchment-dark)", color: "var(--ink)" }
            }
          >
            Sign up
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              maxLength={320}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2"
              style={{ background: "var(--parchment)", borderColor: "var(--parchment-dark)" }}
            />
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={mode === "signup" ? 8 : 1}
              maxLength={256}
              pattern={
                mode === "signup"
                  ? "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9\\s]).{8,256}"
                  : undefined
              }
              title={
                mode === "signup"
                  ? "Use 8–256 characters with uppercase, lowercase, a number, and a symbol."
                  : undefined
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2"
              style={{ background: "var(--parchment)", borderColor: "var(--parchment-dark)" }}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl px-5 py-3 text-sm font-semibold shadow-md disabled:opacity-60"
            style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
          >
            {busy ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        {notice && (
          <p
            className="mt-4 rounded-lg px-4 py-3 text-sm"
            style={{ background: "var(--gold-soft)" }}
          >
            {notice}
          </p>
        )}
        {error && (
          <p
            className="mt-4 rounded-lg px-4 py-3 text-sm"
            style={{ background: "var(--destructive)", color: "var(--destructive-foreground)" }}
          >
            {error}
          </p>
        )}
        {import.meta.env.DEV && <LocalDemoAccess onContinue={onContinueInDemo} />}
      </div>
    </div>
  );
}

/** Second sign-in step when the account has two-factor authentication on. */
function MfaChallenge({ onRestart }: { onRestart: (message: string | null) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const response = await fetch("/api/auth/mfa/verify", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    if (response?.ok) {
      window.location.reload();
      return;
    }
    const body = (await response?.json().catch(() => null)) as {
      error?: string;
      restart?: boolean;
    } | null;
    setBusy(false);
    if (body?.restart) {
      onRestart(body.error ?? "Please sign in again.");
      return;
    }
    setError(body?.error ?? "Couldn't check the code. Try again.");
    setCode("");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <form
        onSubmit={submit}
        className="rounded-2xl p-6 shadow-lg"
        style={{ background: "var(--card)", color: "var(--card-foreground)" }}
      >
        <h1 className="font-display text-3xl font-bold">Two-step sign-in</h1>
        <p className="mt-1 text-sm text-ink/60">
          {useRecovery
            ? "Enter one of your recovery codes. Each code works once."
            : "Open your authenticator app and enter the 6-digit code for Thyme."}
        </p>
        <label htmlFor="mfa-code" className="mt-5 block text-sm font-medium">
          {useRecovery ? "Recovery code" : "Authentication code"}
        </label>
        <input
          id="mfa-code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode={useRecovery ? "text" : "numeric"}
          pattern={useRecovery ? "[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}" : "[0-9 ]{6,7}"}
          maxLength={useRecovery ? 9 : 7}
          placeholder={useRecovery ? "xxxx-xxxx" : "123456"}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="mt-1 w-full rounded-lg border px-3 py-2 text-center font-mono text-2xl tracking-widest text-ink outline-none focus:ring-2"
          style={{ background: "var(--parchment)", borderColor: "var(--parchment-dark)" }}
        />
        <button
          type="submit"
          disabled={busy}
          className="mt-4 w-full rounded-xl px-5 py-3 text-sm font-semibold shadow-md disabled:opacity-60"
          style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
        >
          {busy ? "Checking…" : "Verify"}
        </button>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg px-4 py-3 text-sm"
            style={{ background: "var(--destructive)", color: "var(--destructive-foreground)" }}
          >
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-between text-sm">
          <button
            type="button"
            onClick={() => {
              setUseRecovery((r) => !r);
              setCode("");
              setError(null);
            }}
            className="underline"
          >
            {useRecovery ? "Use authenticator app" : "Lost your phone? Use a recovery code"}
          </button>
          <button type="button" onClick={() => onRestart(null)} className="underline">
            Start over
          </button>
        </div>
      </form>
    </div>
  );
}

function LocalDemoAccess({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--input)" }}>
      <p className="text-sm text-ink/70">
        Just exploring locally? Skip signing in with a temporary demo session.
      </p>
      <button
        type="button"
        onClick={onContinue}
        className="mt-3 w-full rounded-xl border px-5 py-3 text-sm font-semibold transition-colors hover:bg-accent"
        style={{ borderColor: "var(--input)" }}
      >
        Continue in local demo mode
      </button>
    </div>
  );
}

/* ---------------- Profile ---------------- */

function DemoPanel({
  onContinue,
  onSignedOut,
}: {
  onContinue: () => void;
  onSignedOut: () => void;
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div
        className="rounded-2xl p-6 shadow-lg"
        style={{ background: "var(--card)", color: "var(--card-foreground)" }}
      >
        <h1 className="font-display text-3xl font-bold">Local demo mode</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You can explore recipe matching without creating an account. Profile preferences and
          sign-in features are not saved in demo mode.
        </p>
        <button
          type="button"
          onClick={onContinue}
          className="mt-5 w-full rounded-xl px-5 py-3 text-sm font-semibold shadow-md"
          style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
        >
          Continue to your pantry
        </button>
        <button
          type="button"
          onClick={() => {
            endDemoSession();
            onSignedOut();
          }}
          className="mt-3 w-full rounded-xl border px-5 py-3 text-sm font-medium"
          style={{ borderColor: "var(--input)" }}
        >
          Exit demo mode
        </button>
      </div>
    </div>
  );
}

function ProfilePanel({ user, onSignedOut }: { user: AccountUser; onSignedOut: () => void }) {
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [status, setStatus] = useState<
    "loading" | "ready" | "saving" | "saved" | "load-error" | "save-error"
  >("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      try {
        const { profile } = await api<{ profile: SavedProfile | null }>("/api/profile");
        if (cancelled) return;
        setForm({
          display_name: profile?.displayName ?? "",
          restrictions: profile?.restrictions ?? [],
          also_avoid: profile?.alsoAvoid ?? "",
          likes: profile?.likes ?? "",
          dislikes: profile?.dislikes ?? "",
          cuisines: profile?.cuisines ?? "",
          budget: profile?.budget != null ? String(profile.budget) : "",
        });
        setStatus("ready");
      } catch (error) {
        console.error(error);
        if (!cancelled) setStatus("load-error");
      }
    }
    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [user.id, loadAttempt]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      const budgetNum = parseFloat(form.budget);
      await api("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          display_name: form.display_name || null,
          restrictions: form.restrictions,
          also_avoid: form.also_avoid || null,
          likes: form.likes || null,
          dislikes: form.dislikes || null,
          cuisines: form.cuisines || null,
          budget: Number.isFinite(budgetNum) ? budgetNum : null,
        }),
      });
      setStatus("saved");
    } catch (error) {
      console.error(error);
      setStatus("save-error");
    }
  }

  async function signOut() {
    setSignOutError(null);
    try {
      await api("/api/auth/logout", { method: "POST" });
      onSignedOut();
    } catch (error) {
      console.error(error);
      setSignOutError("Couldn't sign out. Please try again.");
    }
  }

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <LanternLoader label="Reading your profile…" />
      </div>
    );
  }

  function toggleRestriction(r: string) {
    setForm((f) => ({
      ...f,
      restrictions: f.restrictions.includes(r)
        ? f.restrictions.filter((x) => x !== r)
        : [...f.restrictions, r],
    }));
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-4xl font-bold" style={{ color: "var(--gold)" }}>
          Your Profile
        </h1>
        <button
          type="button"
          onClick={signOut}
          className="rounded-lg border px-4 py-2 text-sm"
          style={{ borderColor: "var(--input)", color: "var(--parchment)" }}
        >
          Sign out
        </button>
      </div>
      {signOutError && (
        <p role="alert" className="mt-3 text-right text-sm text-destructive">
          {signOutError}
        </p>
      )}
      <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>

      <MfaSettings />

      <form
        onSubmit={save}
        className="mt-6 space-y-6 rounded-2xl p-6 shadow-lg"
        style={{ background: "var(--card)", color: "var(--card-foreground)" }}
      >
        <TextField
          id="display_name"
          label="Display name"
          hint="Shown on recipes and notes you share. Your email is never shown."
          maxLength={40}
          value={form.display_name}
          onChange={(v) => setForm((f) => ({ ...f, display_name: v }))}
        />

        <fieldset>
          <legend className="text-sm font-semibold">Restrictions</legend>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {RESTRICTIONS.map((r) => (
              <label key={r} className="flex items-center gap-2 text-sm capitalize">
                <input
                  type="checkbox"
                  checked={form.restrictions.includes(r)}
                  onChange={() => toggleRestriction(r)}
                  className="h-4 w-4 accent-[var(--moss)]"
                />
                {r}
              </label>
            ))}
          </div>
        </fieldset>

        {status === "load-error" && (
          <div role="alert" className="rounded-lg p-3 text-sm text-destructive">
            <p>
              Your saved profile couldn't be loaded. Your settings are unchanged; retry before
              saving.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                setLoadAttempt((attempt) => attempt + 1);
              }}
              className="mt-2 underline"
            >
              Retry loading profile
            </button>
          </div>
        )}

        <ProfileIngredientField
          id="also_avoid"
          label="Also avoid"
          hint="Choose ingredients from the catalog."
          value={form.also_avoid}
          onChange={(value) => setForm((f) => ({ ...f, also_avoid: value }))}
        />
        <ProfileIngredientField
          id="likes"
          label="Likes"
          hint="Choose ingredients from the catalog."
          value={form.likes}
          onChange={(value) => setForm((f) => ({ ...f, likes: value }))}
        />
        <ProfileIngredientField
          id="dislikes"
          label="Dislikes"
          hint="Recipes containing these ingredients are hidden."
          value={form.dislikes}
          onChange={(value) => setForm((f) => ({ ...f, dislikes: value }))}
        />
        <TextField
          id="cuisines"
          label="Favorite cuisines"
          hint="e.g. italian, chinese, middle eastern"
          value={form.cuisines}
          onChange={(v) => setForm((f) => ({ ...f, cuisines: v }))}
        />
        <div>
          <label htmlFor="budget" className="text-sm font-medium">
            Budget (USD per meal)
          </label>
          <input
            id="budget"
            type="number"
            min={0}
            max={99999999.99}
            step="0.25"
            value={form.budget}
            onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
            className="mt-1 w-40 rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2"
            style={{ background: "var(--parchment)", borderColor: "var(--parchment-dark)" }}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={status === "saving" || status === "load-error"}
            className="rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md disabled:opacity-60"
            style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
          >
            {status === "saving" ? "Saving…" : "Save profile"}
          </button>
          {status === "saved" && (
            <span className="text-sm" style={{ color: "var(--moss)" }}>
              Saved ✓
            </span>
          )}
          {status === "save-error" && (
            <span className="text-sm" style={{ color: "var(--destructive)" }}>
              Couldn't save — try again.
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

function TextField({
  id,
  label,
  hint,
  value,
  onChange,
  maxLength = 500,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {hint && <p className="text-xs text-ink/50">{hint}</p>}
      <input
        id={id}
        type="text"
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2"
        style={{ background: "var(--parchment)", borderColor: "var(--parchment-dark)" }}
      />
    </div>
  );
}

function ProfileIngredientField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const selected = value
    .split(/[,;\n]/)
    .map((ingredient) => ingredient.trim())
    .filter(Boolean);

  function updateSelected(next: string[]) {
    onChange(next.join(", "));
  }

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <p className="text-xs text-ink/50">{hint}</p>
      <div className="mt-2">
        <IngredientSearch
          selected={selected}
          onAdd={(ingredient) =>
            updateSelected(selected.includes(ingredient) ? selected : [...selected, ingredient])
          }
          onRemove={(ingredient) =>
            updateSelected(
              selected.filter((selectedIngredient) => selectedIngredient !== ingredient),
            )
          }
          allowCustom={false}
          placeholder="Search ingredients"
          ariaLabel={label}
          inputId={id}
        />
      </div>
    </div>
  );
}
