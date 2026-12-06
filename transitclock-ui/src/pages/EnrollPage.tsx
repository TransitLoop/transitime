import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

export default function EnrollPage() {
  const navigate = useNavigate();
  const [otpauth, setOtpauth] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ secret: string; otpauth: string }>("/api/v1/admin/totp/enroll", { method: "POST" })
      .then((result) => {
        setSecret(result.secret);
        setOtpauth(result.otpauth);
      })
      .catch((caught: Error) => setError(caught.message));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const result = await api<{ recoveryCodes: string[] }>("/api/v1/admin/totp/confirm", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      setRecovery(result.recoveryCodes);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not confirm");
    }
  }

  return (
    <div className="mx-auto max-w-lg p-6">
      <h1 className="text-2xl font-semibold">Set up the authenticator</h1>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">Add this key to an authenticator app, then enter the first code. The recovery codes are shown once.</p>
      <div className="mt-6 space-y-3 rounded-xl border border-[var(--border)] bg-white p-5">
        <p className="break-all font-mono text-sm">{secret}</p>
        <p className="break-all text-xs text-[var(--muted-foreground)]">{otpauth}</p>
        {recovery.length === 0 ? (
          <form onSubmit={onSubmit} className="space-y-3">
            <input className="w-full rounded-md border border-[var(--border)] px-3 py-2" value={code} onChange={(event) => setCode(event.target.value)} placeholder="6-digit code" />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white" type="submit">Confirm</button>
          </form>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-2 font-mono text-sm">
              {recovery.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white" type="button" onClick={() => navigate("/tokens")}>Continue</button>
          </>
        )}
      </div>
    </div>
  );
}
