// Entry for the hosted demo (vite --mode demo). The mock backend must be installed before the
// app first fetches, so it is imported first.
import "./mock-server"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "../index.css"
import { App } from "../app"
import { DemoBar } from "./demo-bar"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoBar />
    <App />
  </StrictMode>,
)
