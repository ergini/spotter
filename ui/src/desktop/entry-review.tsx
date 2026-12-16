import { createRoot } from "react-dom/client";
import "./desktop.css";
import { Review } from "./review/Review";

createRoot(document.getElementById("root")!).render(<Review />);
