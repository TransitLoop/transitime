import { useEffect, useState } from "react";
import Shell from "../components/Shell";
import { feedUrl, savedAgency, savedToken } from "../feed";

export default function StatusPage() {
  const [body, setBody] = useState("Connect a token on the live map first.");

  useEffect(() => {
    const agencyId = savedAgency();
    const token = savedToken();
    if (!agencyId || !token) return;
    fetch(feedUrl("serverStatus", agencyId, token))
      .then(async (response) => {
        const text = await response.text();
        setBody(response.ok ? JSON.stringify(JSON.parse(text), null, 2) : text);
      })
      .catch((caught: Error) => setBody(caught.message));
  }, []);

  return (
    <Shell title="Server status">
      <pre className="overflow-auto rounded-xl border border-[var(--border)] bg-white p-4 text-xs">{body}</pre>
    </Shell>
  );
}
