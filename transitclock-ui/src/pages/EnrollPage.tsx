import { FormEvent, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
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
    let current = true;
    api<{ secret: string; otpauth: string }>("/api/v1/admin/totp/enroll", { method: "POST" })
      .then((result) => {
        if (!current) return;
        setSecret(result.secret);
        setOtpauth(result.otpauth);
      })
      .catch((caught: Error) => {
        if (current) setError(caught.message);
      });
    return () => {
      current = false;
    };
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
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">Scan the code with an authenticator app, then enter the first code. The recovery codes are shown once.</p>
      <div className="mt-6 space-y-3 rounded-xl border border-[var(--border)] bg-white p-5">
        {otpauth && recovery.length === 0 && (
          <div className="flex justify-center rounded-lg bg-white p-3">
            <QRCodeSVG value={otpauth} size={196} level="M" marginSize={4} title="Authenticator setup code" />
          </div>
        )}
        <p className="break-all text-center font-mono text-sm">{secret}</p>
        {recovery.length === 0 ? (
          <form onSubmit={onSubmit} className="space-y-3">
            <input className="w-full rounded-md border border-[var(--border)]" value={code} onChange={(event) => setCode(event.target.value)} placeholder="6-digit code" />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button className="rounded-md bg-neutral-900 text-white" type="submit">Confirm</button>
          </form>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-2 font-mono text-sm">
              {recovery.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <button className="rounded-md bg-neutral-900 text-white" type="button" onClick={() => navigate("/tokens")}>Continue</button>
          </>
        )}
      </div>
    </div>
  );
}
