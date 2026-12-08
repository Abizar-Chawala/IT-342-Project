import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface MfaStatus {
  enabled: boolean;
  recoveryCodesLeft: number;
}

const inputClass =
  "mt-1 w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2";
const inputStyle = { background: "var(--parchment)", borderColor: "var(--parchment-dark)" };
const primary = { background: "var(--gold)", color: "var(--forest-dark)" };

/** "Two-factor authentication" card on the profile page: turn on (3 steps) or turn off. */
export function MfaSettings() {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: ["mfa-status"],
    queryFn: () => api<MfaStatus>("/api/auth/mfa"),
    retry: false,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["mfa-status"] });

  return (
    <section
      className="mt-6 rounded-2xl p-6 shadow-lg"
      style={{ background: "var(--card)", color: "var(--card-foreground)" }}
      aria-labelledby="mfa-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="mfa-heading" className="font-display text-2xl font-semibold">
          Two-factor authentication
        </h2>
        {status.data && (
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold"
            style={
              status.data.enabled
                ? { background: "var(--moss)", color: "var(--parchment)" }
                : { background: "var(--parchment-dark)", color: "var(--ink)" }
            }
          >
            {status.data.enabled ? "On" : "Off"}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink/60">
        Sign-in asks for a code from an authenticator app (Google Authenticator, Microsoft
        Authenticator, Authy…) as well as your password.
      </p>

      {status.isLoading && <p className="mt-4 text-sm text-ink/60">Checking…</p>}
      {status.error && (
        <p className="mt-4 text-sm text-destructive">
          Couldn't load your security settings: {status.error.message}
        </p>
      )}
      {status.data &&
        (status.data.enabled ? (
          <TurnOff left={status.data.recoveryCodesLeft} onDone={refresh} />
        ) : (
          <TurnOn onDone={refresh} />
        ))}
    </section>
  );
}

function TurnOn({ onDone }: { onDone: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const start = useMutation({
    mutationFn: () =>
      api<{ secret: string; uri: string }>("/api/auth/mfa/setup", { method: "POST" }),
    onSuccess: setSetup,
  });
  const confirm = useMutation({
    mutationFn: () =>
      api<{ recoveryCodes: string[] }>("/api/auth/mfa/enable", {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
    onSuccess: (data) => setRecoveryCodes(data.recoveryCodes),
  });

  if (recoveryCodes) {
    const text = `Thyme recovery codes (each works once)\n\n${recoveryCodes.join("\n")}\n`;
    return (
      <div className="mt-4">
        <p className="text-sm font-semibold" style={{ color: "var(--moss)" }}>
          Two-factor authentication is on. Other devices were signed out.
        </p>
        <p className="mt-3 text-sm">
          Save these recovery codes somewhere safe. If you lose your phone, each one signs you in
          once. <strong>They won't be shown again.</strong>
        </p>
        <ul
          className="mt-3 grid grid-cols-2 gap-2 rounded-lg p-3 font-mono text-sm"
          style={inputStyle}
        >
          {recoveryCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
            download="thyme-recovery-codes.txt"
            className="rounded-xl border px-4 py-2 text-sm font-medium"
            style={{ borderColor: "var(--moss)" }}
          >
            Download codes
          </a>
          <button
            type="button"
            onClick={onDone}
            className="rounded-xl px-4 py-2 text-sm font-semibold shadow-md"
            style={primary}
          >
            I saved them
          </button>
        </div>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="mt-4">
        <button
          type="button"
          onClick={() => start.mutate()}
          disabled={start.isPending}
          className="rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md disabled:opacity-60"
          style={primary}
        >
          {start.isPending ? "Preparing…" : "Turn on two-factor authentication"}
        </button>
        {start.error && <p className="mt-2 text-sm text-destructive">{start.error.message}</p>}
      </div>
    );
  }

  const grouped = setup.secret.match(/.{1,4}/g)?.join(" ") ?? setup.secret;
  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        confirm.mutate();
      }}
    >
      <ol className="list-decimal space-y-3 pl-5 text-sm">
        <li>
          In your authenticator app, choose <em>Add account → Enter a setup key</em> (time-based),
          name it “Thyme”, and type this key:
          <code
            className="mt-2 block select-all break-all rounded-lg p-3 text-center font-mono text-base tracking-wider"
            style={inputStyle}
          >
            {grouped}
          </code>
          <span className="mt-1 block text-xs text-ink/60">
            On your phone?{" "}
            <a href={setup.uri} className="underline">
              Open it in your authenticator app
            </a>{" "}
            instead.
          </span>
        </li>
        <li>
          <label htmlFor="mfa-enable-code">Enter the 6-digit code the app shows:</label>
          <input
            id="mfa-enable-code"
            required
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={`${inputClass} max-w-40 text-center font-mono tracking-widest`}
            style={inputStyle}
          />
        </li>
      </ol>
      <button
        type="submit"
        disabled={confirm.isPending}
        className="rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md disabled:opacity-60"
        style={primary}
      >
        {confirm.isPending ? "Checking…" : "Verify and turn on"}
      </button>
      {confirm.error && (
        <p role="alert" className="text-sm text-destructive">
          {confirm.error.message}
        </p>
      )}
    </form>
  );
}

function TurnOff({ left, onDone }: { left: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const disable = useMutation({
    mutationFn: () =>
      api("/api/auth/mfa/disable", { method: "POST", body: JSON.stringify({ password, code }) }),
    onSuccess: onDone,
  });

  return (
    <div className="mt-4 text-sm">
      <p>
        You have <strong>{left}</strong> unused recovery code{left === 1 ? "" : "s"}.
        {left <= 2 && " Turn two-factor off and on again to get a fresh set."}
      </p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 underline">
          Turn off two-factor authentication
        </button>
      ) : (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            disable.mutate();
          }}
        >
          <p className="text-ink/70">Confirm with your password and a current code.</p>
          <div>
            <label htmlFor="mfa-off-password">Password</label>
            <input
              id="mfa-off-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              style={inputStyle}
            />
          </div>
          <div>
            <label htmlFor="mfa-off-code">Authenticator or recovery code</label>
            <input
              id="mfa-off-code"
              required
              autoComplete="one-time-code"
              maxLength={9}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${inputClass} max-w-48 font-mono`}
              style={inputStyle}
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={disable.isPending}
              className="rounded-xl px-4 py-2 font-semibold disabled:opacity-60"
              style={{ background: "var(--destructive)", color: "var(--destructive-foreground)" }}
            >
              {disable.isPending ? "Turning off…" : "Turn off"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="underline">
              Cancel
            </button>
          </div>
          {disable.error && (
            <p role="alert" className="text-destructive">
              {disable.error.message}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
