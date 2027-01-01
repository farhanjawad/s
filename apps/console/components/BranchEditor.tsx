"use client";

import { createBranch, deactivateBranch, updateBranch, type BranchRecord } from "../lib/console/branchActions";

export function BranchEditor({ branch }: { branch?: BranchRecord }) {
  const action = branch ? updateBranch : createBranch;
  return (
    <form action={action} style={{ display: "grid", gap: "8px", maxWidth: "520px" }}>
      {branch ? <input type="hidden" name="id" value={branch.id} /> : null}
      <label>Name<input name="name" defaultValue={branch?.name ?? ""} required /></label>
      <label>Address<input name="address" defaultValue={branch?.address ?? ""} /></label>
      <label>Phone<input name="phone" defaultValue={branch?.phone ?? ""} /></label>
      <button type="submit">{branch ? "Save changes" : "Create branch"}</button>
      {branch ? <button formAction={deactivateBranch} disabled={!branch.is_active}>Deactivate</button> : null}
    </form>
  );
}
