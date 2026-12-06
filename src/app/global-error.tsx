"use client";

// Last-resort boundary when the root layout itself fails. It replaces the
// whole document, so it cannot rely on fonts or Tailwind having loaded.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-IN">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#faf7f2",
          color: "#1b1a17",
          fontFamily: "system-ui, sans-serif",
          padding: 24,
          textAlign: "center",
        }}
      >
        <div>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>GRPLY couldn&apos;t load</h1>
          <p style={{ color: "#5c574f", margin: "0 0 20px" }}>Please check your connection and try again.</p>
          <button
            onClick={() => retry()}
            style={{
              background: "#13666b",
              color: "#fff",
              border: 0,
              borderRadius: 999,
              padding: "12px 22px",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
