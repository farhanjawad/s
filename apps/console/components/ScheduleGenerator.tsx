"use client";

import { useState, type FormEvent } from "react";
import { generateBatchSchedule } from "../lib/console/scheduleActions";
import type { BatchOption } from "../lib/console/batchActions";

export function ScheduleGenerator({ batches }: { batches: readonly BatchOption[] }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof generateBatchSchedule>> | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(await generateBatchSchedule(new FormData(event.currentTarget)));
  }
  return (
    <form onSubmit={submit}>
      <select name="batch_id" required>
        {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
      </select>
      <button type="submit">Generate schedule</button>
      {result?.error ? (
        <div role="alert">
          <p>{result.error}</p>
          {result.conflict ? (
            <>
              <p>Existing class {result.conflict.id}: {result.conflict.starts_at} to {result.conflict.ends_at} ({result.conflict.status})</p>
              <a href="/admin/classes">Review existing class</a>
            </>
          ) : null}
          <button type="button" onClick={() => setResult(null)}>Cancel proposal</button>
        </div>
      ) : result?.ok ? <p>Schedule generated.</p> : null}
    </form>
  );
}
