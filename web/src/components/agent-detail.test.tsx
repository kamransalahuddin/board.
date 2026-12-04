import { describe, expect, it } from "vitest"
import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react"
import { AgentDetail, questionPreview } from "./agent-detail"
import { buildAgents } from "@/lib/agents"
import type { Post } from "@/lib/types"

function post(id: string, seq: number, extra: Partial<Post> = {}): Post {
  const ts = `2026-11-18T10:00:${String(seq).padStart(2, "0")}.000Z`
  return {
    id,
    agent: "lead",
    kind: "text",
    title: null,
    status: "info",
    key: null,
    live: false,
    created_at: ts,
    updated_at: ts,
    seq,
    gen: "g" + seq,
    payload: { text: "post " + id },
    ...extra,
  }
}

/** The direct children of <main> that AgentDetail renders (AgentDetail itself has no hooks),
 * with each open question's Fragment expanded so its decision section is visible too. */
function rendered(posts: Post[]) {
  const agent = buildAgents(posts)[0]
  const main = AgentDetail({ agent }) as ReactElement<{ children: ReactNode[] }>
  const top = main.props.children.flat().filter(isValidElement) as ReactElement[]
  const inner = top.flatMap((e) =>
    e.type === Fragment
      ? ([(e.props as { children: ReactNode[] }).children].flat(2).filter(isValidElement) as ReactElement[])
      : [e],
  )
  return { top, inner }
}
const keys = (els: ReactElement[]) => els.map((e) => e.key).filter((k) => k !== null)
const classOf = (e: ReactElement) => String((e.props as { className?: string }).className ?? "")

const table = { kind: "table" as const, title: "Drop these tables?", payload: { columns: ["t"], rows: [["users"]] } }

describe("AgentDetail decision vs update card", () => {
  it("never gives a question and an update card the same sibling key", () => {
    // With equal sibling keys React left an answered question's section orphaned on screen.
    for (const posts of [
      [post("p_q", 1, { ...table, status: "blocked" as const })],
      [post("p_old", 1), post("p_q", 2, { ...table, status: "blocked" as const })],
    ]) {
      const { top, inner } = rendered(posts)
      expect(inner.some((e) => classOf(e) === "decision")).toBe(true)
      const k = keys(top)
      expect(new Set(k).size).toBe(k.length)
    }
  })

  it("an answered question leaves the decision area and its title shows already revealed", () => {
    const { top, inner } = rendered([
      post("p_old", 1),
      post("p_q", 3, { ...table, payload: { ...table.payload, reply: { action: "approve", text: null, at: "x" } } }),
    ])
    expect(inner.some((e) => classOf(e) === "decision")).toBe(false)
    const slot = top.find((e) => e.key === "p_q")!
    const card = ([(slot.props as { children: ReactNode[] }).children].flat(2).filter(isValidElement) as ReactElement[])
      .find((e) => classOf(e).includes("update"))
    expect(card).toBeDefined()
    const title = ([(card!.props as { children: ReactNode[] }).children].flat(2) as ReactElement[]).find(
      (c) => isValidElement(c) && (c.props as { revealed?: boolean }).revealed !== undefined,
    )
    expect((title!.props as { revealed: boolean }).revealed).toBe(true)
  })
})

describe("AgentDetail shows what the agent and its subagents posted", () => {
  it("a parent's page lists its subagents' charts and images, newest first", () => {
    const posts = [
      post("p_start", 1),
      post("p_chart", 2, { agent: "lead/charts", kind: "chart", payload: { option: { series: [] } } }),
      post("p_img", 3, { agent: "lead/charts", kind: "image", payload: { url: "/api/assets/a_x", mime: "image/png" } }),
      post("p_done", 4, { status: "ok" }),
    ]
    const { top } = rendered(posts)
    expect(top.map((e) => e.key).filter((k) => k?.startsWith("p_"))).toEqual(["p_done", "p_img", "p_chart", "p_start"])
  })

  it("a subagent's open question is not shown as a plain card on the parent", () => {
    const { top } = rendered([post("p_start", 1), post("p_q", 2, { agent: "lead/x", status: "blocked" })])
    expect(top.some((e) => e.key === "p_q")).toBe(false)
  })
})

describe("questionPreview", () => {
  const ask = (extra: Partial<Post>) =>
    post("q", 1, { status: "blocked", title: "Need you", ...extra })

  it("shows the first body line of an open question under a vague title", () => {
    expect(questionPreview(ask({ payload: { text: "\nDrop the table?\nmore" } }))).toBe("Drop the table?")
    expect(questionPreview(ask({ kind: "markdown", payload: { markdown: "Ship it?" } }))).toBe("Ship it?")
  })

  it("stays quiet when there is nothing extra to show", () => {
    expect(questionPreview(ask({ status: "info", payload: { text: "x" } }))).toBeNull()
    expect(questionPreview(ask({ payload: { text: "x", reply: "yes" } }))).toBeNull()
    expect(questionPreview(ask({ title: null, payload: { text: "x" } }))).toBeNull()
    expect(questionPreview(ask({ payload: { text: "Need you" } }))).toBeNull()
    expect(questionPreview(ask({ kind: "table", payload: { columns: [], rows: [] } }))).toBeNull()
  })
})

describe("questionPreview with Markdown and logs", () => {
  const md = (markdown: string) =>
    questionPreview(post("q", 1, { status: "blocked", title: "Need you", kind: "markdown", payload: { markdown } }))

  it("flattens Markdown to the first line of prose", () => {
    expect(md("## Schema change\n**Can I drop** the `sessions` table?")).toBe("Can I drop the sessions table?")
    expect(md("- [Ship](https://x.dev) it _today_?")).toBe("Ship it today?")
    expect(md("> 1. Merge ~~now~~ or later?")).toBe("Merge now or later?")
    expect(md("```\nrm -rf old/\n```\n---\nRun this?")).toBe("Run this?")
    expect(md("Keep snake_case and 2*3*4 as is?")).toBe("Keep snake_case and 2*3*4 as is?")
  })

  it("leaves plain text alone and skips logs", () => {
    const text = post("q", 1, { status: "blocked", title: "Need you", payload: { text: "**literal** ok?" } })
    expect(questionPreview(text)).toBe("**literal** ok?")
    const log = post("q", 1, { status: "blocked", title: "Build failed", kind: "log", payload: { text: "vite building..." } })
    expect(questionPreview(log)).toBeNull()
  })
})
