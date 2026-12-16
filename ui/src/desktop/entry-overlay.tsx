import { createRoot } from "react-dom/client";
import "./desktop.css";
import { Overlay } from "./overlay/Overlay";

createRoot(document.getElementById("root")!).render(<Overlay />);
