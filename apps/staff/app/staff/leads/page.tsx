import { LeadEditor } from "@scientica/console/components/LeadEditor";
import { getLeads } from "@scientica/console/lib/console/leadActions";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const data = await getLeads();
  return (
    <section>
      <h1>Front-Desk Lead Tracker</h1>
      <LeadEditor leads={data.leads} />
      <h2>Lead history</h2>
      {data.audit.map(entry => <p key={entry.id}>{entry.created_at} — {entry.action} — lead {entry.lead_id ?? "deleted"} — actor {entry.actor_id ?? "unknown"}</p>)}
    </section>
  );
}
