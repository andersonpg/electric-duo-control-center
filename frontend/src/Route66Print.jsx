import React from "react";
import Route66Reports from "./Route66Reports";

export default function Route66Print({ currentUser }) {
  const searchParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const type = searchParams.get("type") === "shorts" ? "shorts" : "long";
  const sponsor = searchParams.get("sponsor") || "";

  return (
    <div className="min-h-screen bg-white">
      <style>{`
        @page {
          size: letter;
          margin: 0.45in;
        }
      `}</style>
      <Route66Reports
        currentUser={currentUser}
        isPrintMode={true}
        printType={type}
        sponsorFromUrl={sponsor}
      />
    </div>
  );
}
