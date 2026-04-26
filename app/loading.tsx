export default function Loading() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        color: "#f3f6ff"
      }}
    >
      <div
        style={{
          padding: "1.2rem 1.4rem",
          borderRadius: "1rem",
          border: "1px solid rgba(255,255,255,0.08)",
          background: "rgba(18, 19, 23, 0.92)",
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: "#a8b0cc"
        }}
      >
        Synchronizing Neural Graph...
      </div>
    </main>
  );
}
