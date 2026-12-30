import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/App";
import { installMotion } from "./components/motion";
import "./styles/global.css";

installMotion();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
