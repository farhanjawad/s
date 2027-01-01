import { draftHonorariumPayouts } from "../lib/console/honorariumActions";

type HonorariumEditorProps = {
  branches: Array<{ id: string; name: string }>;
  payouts: Array<{
    id: string;
    teacher_name: string;
    branch_name: string;
    period_start: string;
    period_end: string;
    amount: string;
    status: string;
    line_count: number;
  }>;
};

export function HonorariumEditor({ branches, payouts }: HonorariumEditorProps) {
  return (
    <section>
      <h2>Draft payouts from confirmed classes</h2>
      <p>Every confirmed class in the selected branch and date range is included. Classes already assigned to a payout prevent the entire draft from being saved.</p>
      <form action={draftHonorariumPayouts} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
        <label>
          Branch
          <select name="branch_id" required>
            {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </label>
        <label>Period start<input name="period_start" type="date" required /></label>
        <label>Period end<input name="period_end" type="date" required /></label>
        <button type="submit">Create honorarium drafts</button>
      </form>

      <h2>Honorarium payouts</h2>
      {payouts.map(payout => (
        <article key={payout.id} style={{ borderTop: "1px solid #ddd", padding: "12px 0" }}>
          <h3>{payout.teacher_name} — {payout.amount}</h3>
          <p>{payout.branch_name} · {payout.period_start} to {payout.period_end} · {payout.line_count} classes · {payout.status}</p>
        </article>
      ))}
    </section>
  );
}
