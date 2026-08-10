import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ExplorerApp } from "./ExplorerApp";
import "@xyflow/react/dist/style.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ExplorerApp />
  </StrictMode>,
);
