import React, { Suspense, lazy } from "react";
import ReactDOM from "react-dom/client";
import "./App.css";

const App = lazy(() => import("./App"));
const PosPublicReceiptView = lazy(() =>
  import("./components/pos-public-receipt-view").then((m) => ({
    default: m.PosPublicReceiptView,
  }))
);

function getPublicReceiptId(): string | null {
  if (typeof window === "undefined") return null;
  const match = window.location.pathname.match(/^\/receipt\/([^/]+)\/?$/i);
  return match ? decodeURIComponent(match[1]) : null;
}

const publicReceiptId = getPublicReceiptId();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Suspense
      fallback={
        <div className="flex min-h-dvh w-full items-center justify-center bg-[#F4F6F4]">
          <div className="size-8 animate-spin rounded-full border-[3px] border-neutral-200 border-t-[#9DE100]" />
        </div>
      }
    >
      {publicReceiptId ? (
        <PosPublicReceiptView transactionId={publicReceiptId} />
      ) : (
        <App />
      )}
    </Suspense>
  </React.StrictMode>
);
