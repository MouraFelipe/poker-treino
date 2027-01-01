import { createRoot } from "react-dom/client";
import { App } from "./poker/ui/App";
import "./styles.css";

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
