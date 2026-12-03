// Demo build only (vite --mode demo, used for the hosted preview). Stands in for `board serve`
// inside the browser: the snapshot, single-post fetches, replies and the event stream are all
// answered locally from a recorded sample board, so the page code runs unchanged.
import type { Post } from "@/lib/types"
import recorded from "./snapshot.json"

const snapshot = recorded as unknown as { posts: Post[]; seq: number; epoch: string }
let seq = snapshot.seq

// Spread the recorded posts over the last half hour so the times read naturally.
const now = Date.now()
const posts = new Map<string, Post>()
for (const p of snapshot.posts) {
  const at = new Date(now - (snapshot.seq - p.seq) * 3 * 60_000 - 60_000).toISOString()
  posts.set(p.id, { ...p, created_at: at, updated_at: at })
}

const streams = new Set<FakeEventSource>()

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
}

function reply(id: string, body: { action?: string; text?: string | null }) {
  const post = posts.get(id)
  if (!post) return json({ error: `no post ${id}` }, 404)
  if (post.payload.reply) return json({ error: "already answered" }, 409)
  if (post.status !== "blocked") return json({ error: "post is not waiting for input" }, 409)
  const at = new Date().toISOString()
  seq += 1
  const answered: Post = {
    ...post,
    status: "info",
    updated_at: at,
    seq,
    payload: { ...post.payload, reply: { action: body.action, text: body.text ?? null, at } },
  }
  posts.set(id, answered)
  for (const s of streams) s.emit("post", answered)
  return json(answered)
}

const realFetch = window.fetch.bind(window)
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, location.href)
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase()
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) {
    const parts = url.pathname.split("/").filter(Boolean) // ["api", "posts", id?, "reply"?]
    if (parts[1] === "posts" && parts.length === 2 && method === "GET") {
      return json({ posts: [...posts.values()], seq, epoch: snapshot.epoch })
    }
    if (parts[1] === "posts" && parts.length === 3 && method === "GET") {
      const post = posts.get(decodeURIComponent(parts[2]))
      return post ? json(post) : json({ error: "not found" }, 404)
    }
    if (parts[1] === "posts" && parts[3] === "reply" && method === "POST") {
      return reply(decodeURIComponent(parts[2]), JSON.parse(String(init?.body ?? "{}")))
    }
    return json({ error: "Not available in the demo" }, 404)
  }
  return realFetch(input, init)
}

class FakeEventSource extends EventTarget {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2
  readonly CONNECTING = 0
  readonly OPEN = 1
  readonly CLOSED = 2
  readyState = 0
  onopen: ((e: Event) => void) | null = null
  onerror: ((e: Event) => void) | null = null
  onmessage: ((e: MessageEvent) => void) | null = null
  readonly url: string
  private pinger: ReturnType<typeof setInterval>
  constructor(url: string) {
    super()
    this.url = url
    streams.add(this)
    setTimeout(() => {
      if (this.readyState === 2) return
      this.readyState = 1
      this.onopen?.(new Event("open"))
      this.emit("hello", { epoch: snapshot.epoch, seq })
    }, 0)
    this.pinger = setInterval(() => this.emit("ping", {}), 15_000)
  }
  emit(type: string, data: unknown) {
    if (this.readyState !== 1) return
    this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data), lastEventId: `${snapshot.epoch}:${seq}` }))
  }
  close() {
    this.readyState = 2
    clearInterval(this.pinger)
    streams.delete(this)
  }
}

window.EventSource = FakeEventSource as unknown as typeof EventSource
