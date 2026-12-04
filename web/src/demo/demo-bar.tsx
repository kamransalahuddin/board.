// Demo build only: tells visitors this is sample data and how to get Board. on their computer.
import { useState } from "react"
import "./demo-bar.css"

const REPO = "https://github.com/kamransalahuddin/board."
const INSTALL = `pip install git+${REPO}`

export function DemoBar() {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(INSTALL)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard is optional */ }
  }
  return (
    <aside className="demo-bar" aria-label="About this demo">
      <span className="demo-note">Demo with sample data. Run Board. on your computer:</span>
      <code className="demo-cmd">{INSTALL}</code>
      <span className="demo-actions">
        <button type="button" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        <a href={`${REPO}/archive/refs/heads/main.zip`}>Download ZIP</a>
        <a href={REPO}>GitHub</a>
      </span>
    </aside>
  )
}
