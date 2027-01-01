import { HandoutTracker } from "@scientica/console/components/HandoutTracker";

export const dynamic = "force-dynamic";

export default function HandoutsPage() {
  return (
    <section>
      <h1>Lecture Sheet Handout Tracker</h1>
      <HandoutTracker />
    </section>
  );
}
