import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./src/refine.css";
import { App } from "./src/App";

if (
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("debug") === "1"
) {
  window.alert(
    `refine. bundle OK — ${new Date().toISOString()}\n(Remove ?debug=1 when done testing.)`,
  );
}

const el = document.getElementById("refine-root");
if (!el) {
  throw new Error("refine root missing");
}

createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
