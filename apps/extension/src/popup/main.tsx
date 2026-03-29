import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles/tailwind.css"; // Tailwind stays local to extension
import { Popup } from "./Popup";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("EcoPrompt popup root missing");
}

createRoot(rootEl).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
