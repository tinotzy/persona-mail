import { NextRequest, NextResponse } from "next/server";
import { isValidEmail } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BASE_URL = "https://emailnator.com";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; PersonaMail/1.0)",
  Accept: "application/json, text/plain, */*",
  "Content-Type": "application/json",
  Origin: BASE_URL,
  Referer: BASE_URL + "/",
};

// Best-effort per-instance guard. Use a durable edge/WAF rate limiter before public production launch.
const hits = new Map<string, { count: number; reset: number }>();
function allowed(ip: string) {
  const now = Date.now();
  const item = hits.get(ip);
  if (!item || item.reset <= now) { hits.set(ip, { count: 1, reset: now + 60_000 }); return true; }
  if (item.count >= 12) return false;
  item.count += 1;
  return true;
}

type JsonObject = Record<string, unknown>;

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function upstream(path: string, init: RequestInit = {}): Promise<JsonObject> {
  let response: Response;
  try {
    response = await fetch(BASE_URL + path, { ...init, headers: { ...HEADERS, ...(init.headers || {}) }, cache: "no-store", signal: AbortSignal.timeout(15000) });
  } catch {
    // Network failure or 15s timeout — surface a clear message instead of a raw fetch error.
    throw new Error("Email provider tidak dapat dihubungi atau timeout. Coba lagi sebentar.");
  }
  const raw = await response.text();
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error("Email provider returned an unexpected response."); }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("Email provider returned an unexpected response.");
  const data = parsed as JsonObject;
  if (!response.ok) throw new Error(str(data.message) || str(data.error) || `Provider error: HTTP ${response.status}`);
  return data;
}

export async function POST(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowed(forwarded)) return NextResponse.json({ error: "Terlalu banyak permintaan. Coba lagi sebentar." }, { status: 429 });
  try {
    const body = await request.json();
    const action = String(body?.action || "");
    if (action === "generate") {
      const data = await upstream("/api/generate-email", { method: "POST", body: JSON.stringify({ ids: [1, 2, 3, 8] }) });
      const email = str(data.email);
      if (data.status !== "success" || !email) throw new Error("Provider gagal membuat alamat email.");
      return NextResponse.json({ email, type: str(data.type) || null });
    }
    if (action === "inbox") {
      const email = String(body?.email || "").trim().toLowerCase();
      // Accept any well-formed domain the upstream provider returns
      // (gmail.com, googlemail.com, smartnator.com, ...) — not just gmail.com.
      if (!isValidEmail(email)) return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
      const data = await upstream("/api/message-list", { method: "POST", body: JSON.stringify({ email, limit: 50 }) });
      const messages = Array.isArray(data.messages) ? (data.messages as JsonObject[]) : [];
      const messageCount = typeof data.message_count === "number" ? data.message_count : 0;
      return NextResponse.json({ messages, messageCount });
    }
    if (action === "read") {
      const id = String(body?.id || "").trim();
      if (!id || id.length > 300) return NextResponse.json({ error: "ID pesan tidak valid." }, { status: 400 });
      const data = await upstream("/api/message/" + encodeURIComponent(id), { method: "GET" });
      const html = str(data.content);
      const text = html.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/\s+/g, " ").trim();
      return NextResponse.json({ id: str(data.id) || id, from: str(data.from), subject: str(data.subject) || "(Tanpa subjek)", date: str(data.date), text });
    }
    if (action === "delete") {
      const id = String(body?.id || "").trim();
      if (!id || id.length > 300) return NextResponse.json({ error: "ID pesan tidak valid." }, { status: 400 });
      await upstream("/api/delete-message/" + encodeURIComponent(id), { method: "DELETE" });
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Terjadi kesalahan pada server.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
