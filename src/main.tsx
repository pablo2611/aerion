import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/syne/latin-600.css";
import "@fontsource/syne/latin-700.css";
import "@fontsource-variable/space-grotesk";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./index.css";
import { loadLanguage } from "./i18n";

/* Texts are translated while the app's modules load, so the dictionary comes first. */
void loadLanguage().then(() => import("./App")).then(({ default: App }) =>
  createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>)
);
