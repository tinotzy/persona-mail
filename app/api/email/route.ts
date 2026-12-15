import { NextRequest, NextResponse } from "next/server";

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

async function upstream(path: string, init: RequestInit = {}) {
  const response = await fetch(BASE_URL + path, { ...init, headers: { ...HEADERS, ...(init.headers || {}) }, cache: "no-store", signal: AbortSignal.timeout(15000) });
  const raw = await response.text();
  let data: any;
  try { data = JSON.parse(raw); } catch { throw new Error("Email provider returned an unexpected response."); }
  if (!response.ok) throw new Error(data?.message || data?.error || `Provider error: HTTP ${response.status}`);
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
      if (data.status !== "success" || !data.email) throw new Error("Provider gagal membuat alamat email.");
      return NextResponse.json({ email: data.email, type: data.type || null });
    }
    if (action === "inbox") {
      const email = String(body?.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@gmail\.com$/i.test(email)) return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
      const data = await upstream("/api/message-list", { method: "POST", body: JSON.stringify({ email, limit: 50 }) });
      return NextResponse.json({ messages: Array.isArray(data.messages) ? data.messages : [], messageCount: data.message_count ?? 0 });
    }
    if (action === "read") {
      const id = String(body?.id || "").trim();
      if (!id || id.length > 300) return NextResponse.json({ error: "ID pesan tidak valid." }, { status: 400 });
      const data = await upstream("/api/message/" + encodeURIComponent(id), { method: "GET" });
      const html = String(data.content || "");
      const text = html.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/\s+/g, " ").trim();
      return NextResponse.json({ id: data.id || id, from: data.from || "", subject: data.subject || "(Tanpa subjek)", date: data.date || "", text });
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
