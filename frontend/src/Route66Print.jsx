import React, { useEffect } from "react";
import Route66Reports from "./Route66Reports";

export default function Route66Print({ currentUser }) {
  const searchParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const type = searchParams.get("type") === "shorts" ? "shorts" : "long";
  const sponsor = searchParams.get("sponsor") || "";
  const autoprint = searchParams.get("autoprint") === "1";

  useEffect(() => {
    if (!autoprint) return;
    let triggered = false;
    const interval = setInterval(() => {
      const readyEl = document.querySelector("[data-route66-print-ready='true']");
      if (readyEl && !triggered) {
        triggered = true;
        clearInterval(interval);
        setTimeout(() => {
          window.print();
        }, 300);
      }
    }, 150);
    return () => clearInterval(interval);
  }, [autoprint]);

  return (
    <div className="min-h-screen bg-white">
      <style>{`
        @page {
          size: letter;
          margin: 0.45in;
        }
        @media print {
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="no-print max-w-[880px] mx-auto px-6 pt-4 flex justify-end">
        <button
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow cursor-pointer"
        >
          Print / Save as PDF
        </button>
      </div>
      <Route66Reports
        currentUser={currentUser}
        isPrintMode={true}
        printType={type}
        sponsorFromUrl={sponsor}
      />
    </div>
  );
}
