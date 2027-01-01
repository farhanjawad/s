import { approveHonorariumPayout } from "../lib/console/honorariumActions";

type HonorariumApprovalQueueProps = {
  payouts: Array<{
    id: string;
    teacher_name: string;
    branch_name: string;
    period_start: string;
    period_end: string;
    amount: string;
    status: string;
    line_count: number;
    approver_name: string | null;
    approved_at: string | null;
    approval_reason: string | null;
  }>;
};

export function HonorariumApprovalQueue({ payouts }: HonorariumApprovalQueueProps) {
  return (
    <section>
      {payouts.map(payout => (
        <article key={payout.id} style={{ borderTop: "1px solid #ddd", padding: "12px 0" }}>
          <h2>{payout.teacher_name} — {payout.amount}</h2>
          <p>{payout.branch_name} · {payout.period_start} to {payout.period_end} · {payout.line_count} classes · {payout.status}</p>
          {payout.approver_name ? (
            <p>Approved by {payout.approver_name} at {payout.approved_at}; reason: {payout.approval_reason}</p>
          ) : null}
          {payout.status === "draft" ? (
            <form action={approveHonorariumPayout} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
              <input type="hidden" name="id" value={payout.id} />
              <label>Approval reason<textarea name="reason" maxLength={1000} required /></label>
              <button type="submit">Approve payout</button>
            </form>
          ) : null}
        </article>
      ))}
    </section>
  );
}
