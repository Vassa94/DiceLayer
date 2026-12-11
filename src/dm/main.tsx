import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../shared/index.css";
import { DmApp } from "./DmApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DmApp />
  </StrictMode>
);
