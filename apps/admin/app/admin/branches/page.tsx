import { BranchEditor } from "@scientica/console/components/BranchEditor";
import { getBranchAudit, getBranches } from "@scientica/console/lib/console/branchActions";

export const dynamic = "force-dynamic";

export default async function BranchesPage() {
  const branches = await getBranches();
  const audit = await getBranchAudit();
  return (
    <section>
      <h1>Branches</h1>
      <BranchEditor />
      <h2>Branches</h2>
      {branches.map(branch => (
        <article key={branch.id} style={{ borderTop: "1px solid #ddd", paddingTop: "16px" }}>
          <h3>{branch.name}</h3>
          <p>{branch.address ?? ""} {branch.phone ?? ""}</p>
          <p>{branch.is_active ? "Active" : "Deactivated"}</p>
          <BranchEditor branch={branch} />
        </article>
      ))}
      <h2>Audit history</h2>
      {audit.map(entry => (
        <article key={entry.id}>
          <p>{entry.created_at} â€” {entry.action} â€” branch {entry.branch_id ?? "deleted"} â€” actor {entry.actor_id ?? "unknown"}</p>
          <pre>{JSON.stringify(entry.changed_fields)}</pre>
        </article>
      ))}
    </section>
  );
}
