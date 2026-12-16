import { createRoot } from "react-dom/client";
import "./desktop.css";
import { Bar } from "./bar/Bar";

createRoot(document.getElementById("root")!).render(<Bar />);
