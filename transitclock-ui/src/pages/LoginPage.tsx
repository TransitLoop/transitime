import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, LoginResult } from "../api";

export default function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [mfa, setMfa] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (!mfa) {
        const result = await api<LoginResult>("/api/v1/admin/login", {
          method: "POST",
          body: JSON.stringify({ username, password }),
        });
        if (result.status === "mfa_required") {
          setMfa(true);
          return;
        }
        navigate("/enroll");
        return;
      }
      await api("/api/v1/admin/login/totp", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      navigate("/tokens");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login failed");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={onSubmit} className="w-full max-w-md space-y-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-8 shadow-sm">
        <div>
          <h1 className="text-2xl font-semibold">Sign in</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">TransitClock administration</p>
        </div>
        {mfa ? (
          <label className="block text-sm">
            Authenticator code
            <input className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2" value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoFocus />
          </label>
        ) : (
          <>
            <label className="block text-sm">
              Username
              <input className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2" value={username} onChange={(event) => setUsername(event.target.value)} />
            </label>
            <label className="block text-sm">
              Password
              <input className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
          </>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white" type="submit">
          {mfa ? "Verify" : "Continue"}
        </button>
      </form>
    </div>
  );
}
