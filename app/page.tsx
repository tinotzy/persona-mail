"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Mail = { id?: string; message_id?: string; _id?: string; from?: string; subject?: string; date?: string; [key: string]: unknown };
type Message = { id: string; from: string; subject: string; date: string; text: string };

async function api(action: string, payload: Record<string, unknown> = {}) {
  const response = await fetch("/api/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Permintaan gagal.");
  return data;
}

export default function Home() {
  const [email, setEmail] = useState("");
  const [messages, setMessages] = useState<Mail[]>([]);
  const [selected, setSelected] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [lastChecked, setLastChecked] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadInbox = useCallback(async (address: string, quiet = false) => {
    if (!address) return;
    if (!quiet) setRefreshing(true);
    try {
      const data = await api("inbox", { email: address });
      setMessages(data.messages || []);
      setLastChecked(new Date().toLocaleTimeString());
      setError("");
    } catch (e) { if (!quiet) setError(e instanceof Error ? e.message : "Gagal memuat inbox."); }
    finally { if (!quiet) setRefreshing(false); }
  }, []);

  const generate = async () => {
    setBusy(true); setError(""); setMessages([]); setSelected(null);
    try {
      const data = await api("generate");
      setEmail(data.email);
      await loadInbox(data.email);
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal membuat email."); }
    finally { setBusy(false); }
  };

  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    if (email) timer.current = setInterval(() => loadInbox(email, true), 12000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [email, loadInbox]);

  const copy = async () => {
    if (!email) return;
    try { await navigator.clipboard.writeText(email); setCopied(true); setTimeout(() => setCopied(false), 1600); }
    catch { setError("Clipboard tidak tersedia di browser ini."); }
  };

  const read = async (mail: Mail) => {
    const id = String(mail.id || mail.message_id || mail._id || "");
    if (!id) { setError("Provider tidak mengirimkan ID pesan."); return; }
    setBusy(true); setError("");
    try { const data = await api("read", { id }); setSelected(data); }
    catch (e) { setError(e instanceof Error ? e.message : "Gagal membaca pesan."); }
    finally { setBusy(false); }
  };

  const remove = async (mail: Mail) => {
    const id = String(mail.id || mail.message_id || mail._id || "");
    if (!id) return;
    try { await api("delete", { id }); setMessages(current => current.filter(m => String(m.id || m.message_id || m._id || "") !== id)); if (selected?.id === id) setSelected(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Gagal menghapus pesan."); }
  };

  const otp = (subject: unknown, from: unknown) => {
    const match = String(subject || "") .match(/(?:^|\D)(\d{4,8})(?:\D|$)/);
    return match?.[1] || null;
  };

  return <main className="shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">✳</div><span>PERSONA MAIL</span></div><div className="top-note">TEMPORARY INBOX / BETA</div></header>
    <section className="hero"><div className="eyebrow">NO SIGN-UP · QUICK INBOX</div><h1>Your inbox.<br/><span>Your rules.</span></h1><p>Generate a temporary email address, receive messages, and read verification codes in one clean space.</p></section>
    <section className="panel">
      <div className="panel-head"><h2>01 / Your email address</h2><div className="status"><span className="dot"/>{email ? "ADDRESS ACTIVE" : "READY TO GENERATE"}</div></div>
      <div className="address-row"><div className="address-box">{email || "your-address-will-appear-here@gmail.com"}</div><button className="btn ghost" onClick={copy} disabled={!email}>{copied ? "COPIED ✓" : "COPY"}</button></div>
      <div className="actions"><button className="btn" onClick={generate} disabled={busy}>{busy ? <><span className="spinner"/> WORKING...</> : email ? "＋ GENERATE NEW" : "✳ GENERATE EMAIL"}</button><button className="btn secondary" onClick={() => loadInbox(email)} disabled={!email || refreshing}>{refreshing ? "REFRESHING..." : "↻ REFRESH INBOX"}</button></div>
      <p className="hint">A new address is created by the upstream email provider. Keep this page open while waiting for incoming messages.</p>
      {error && <div className="error" role="alert">{error}</div>}
    </section>
    <section className="inbox"><div className="inbox-head"><h2>Inbox / Messages</h2><span className="count">{messages.length} RECEIVED</span></div>
      <div className="mail-list">{messages.length ? messages.map((mail, index) => { const id = String(mail.id || mail.message_id || mail._id || index); const code = otp(mail.subject, mail.from); return <div className="mail-item" key={id}><div className="mail-main" onClick={() => read(mail)}><div className="mail-from">{String(mail.from || "Unknown sender")}</div><div className="mail-subject">{String(mail.subject || "(No subject)")}{code && <span className="mono"> · OTP {code}</span>}</div></div><div style={{display:"flex",alignItems:"center",gap:10}}><span className="mail-date">{String(mail.date || "")}</span><button className="btn ghost" style={{padding:"7px 9px",fontSize:11}} onClick={() => remove(mail)} aria-label="Delete message">×</button></div></div>; }) : <div className="empty"><div className="empty-icon">✉</div><strong>{email ? "Your inbox is empty" : "Nothing here yet"}</strong><p>{email ? "Incoming messages will appear here. Inbox checks automatically every 12 seconds." : "Generate an address to start receiving messages."}</p></div>}</div>
      {lastChecked && <p className="hint mono">LAST CHECKED: {lastChecked} · AUTO-REFRESH: 12 SEC</p>}
    </section>
    <footer className="footer"><span>PERSONA MAIL © {new Date().getFullYear()}</span><span>BUILT FOR TEMPORARY USE ONLY</span></footer>
    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><article className="modal" onClick={e => e.stopPropagation()}><div className="modal-top"><div><div className="small-label">MESSAGE DETAILS</div><h3>{selected.subject}</h3></div><button className="btn ghost" onClick={() => setSelected(null)}>CLOSE ×</button></div><div className="small-label">FROM</div><div>{selected.from}</div><div className="small-label">DATE</div><div>{selected.date}</div><div className="message-text">{selected.text || "(No readable text content)"}</div></article></div>}
    <div style={{maxWidth:820,margin:"20px auto 0",fontSize:11,lineHeight:1.6,color:"#625e55"}}>Privacy note: this provider may use public/shared inboxes. Do not use temporary email for banking, personal accounts, sensitive information, or account recovery. Messages may be visible to anyone who knows the address.</div>
  </main>;
}
