"use client";

export default function OfflinePage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px", textAlign: "center" }}>
      <section>
        <h1>You are offline</h1>
        <p style={{ color: "#64748b" }}>The exam shell remains available, but no answer or submission is confirmed until the server acknowledges it.</p>
        <button type="button" onClick={() => window.location.reload()} style={{ minHeight: "44px" }}>
          Retry connection
        </button>
      </section>
    </main>
  );
}
