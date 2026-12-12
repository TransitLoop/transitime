import { useEffect, useState } from "react";
import { useAgencies } from "../agencies";
import Shell from "../components/Shell";
import { feedUrl } from "../feed";

export default function StatusPage() {
  const { agencyId, agencies } = useAgencies();
  const agency = agencies.find((item) => item.agencyId === agencyId);
  const [body, setBody] = useState("Select an agency.");

  useEffect(() => {
    if (!agencyId) {
      setBody("Select an agency.");
      return;
    }
    fetch(feedUrl("serverStatus", agencyId), { credentials: "include" })
      .then(async (response) => {
        const text = await response.text();
        setBody(response.ok ? JSON.stringify(JSON.parse(text), null, 2) : text);
      })
      .catch((caught: Error) => setBody(caught.message));
  }, [agencyId]);

  return (
    <Shell title="Server status">
      <p className="mb-4 text-sm text-[var(--muted-foreground)]">{agency ? agency.name : "Select an agency."}</p>
      <pre className="overflow-auto rounded-xl border border-[var(--border)] bg-white p-4 text-xs">{body}</pre>
    </Shell>
  );
}
