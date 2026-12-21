/**
 * @file Browser entry point for `@gate/stage1-playground`.
 * Imports `@gate/ui/tokens.css` once at root so CSS variables apply across the whole document.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@gate/ui/tokens.css";
import { App } from "./App.js";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
