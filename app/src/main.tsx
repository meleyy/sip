import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";
import { Main } from "./views/Main";
import { Island } from "./views/Island";

import { isTauri } from "./lib/sip";

const view = new URLSearchParams(location.search).get("view");
// In a plain browser, show the windows on a desktop-like backdrop.
if (!isTauri) document.body.style.background = "#d9dbe0";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{view === "reminder" ? <Island /> : <Main />}</React.StrictMode>,
);
