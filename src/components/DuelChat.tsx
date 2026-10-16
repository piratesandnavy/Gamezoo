import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

interface Msg { id: string; sender_id: string; body: string; created_at: string }

/** Owned duel stickers are sent as ":sticker:<key>:" and rendered big. */
const STICKERS: Record<string, { icon: string; label: string }> = {
  gg_crown: { icon: "👑", label: "GG" },
  mic_drop: { icon: "🎤", label: "MIC DROP" },
  salt: { icon: "🧂", label: "SALTY?" },
  snowman: { icon: "⛄", label: "RESPECT" },
};
const stickerOf = (body: string) => /^:sticker:([a-z_]+):$/.exec(body)?.[1];

const QUICK = ["GG 🤝", "Bring it 🔥", "Too easy 😎", "Rematch? ⚔️", "Nice run 👏"];

/** Live chat between the two duelists, styled like the 1V1 challenge card. */
export default function DuelChat({ challengeId, opponentName, compact = false, minimal = false }: {
  challengeId: string; opponentName?: string; compact?: boolean; minimal?: boolean;
}) {
  const { user } = useAuth();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const [owned, setOwned] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase.from("user_purchases").select("gem_store_items!inner(sub_category, metadata)")
      .eq("user_id", user.id).eq("gem_store_items.sub_category", "duel_sticker")
      .then(({ data }) => setOwned([...new Set((data ?? []).map((r: any) => r.gem_store_items?.metadata?.sticker).filter((k: string) => k && STICKERS[k]))]));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    supabase.from("duel_messages" as any).select("id, sender_id, body, created_at")
      .eq("challenge_id", challengeId).order("created_at").limit(100)
      .then(({ data }) => { if (alive) setMsgs((data as any as Msg[]) ?? []); });
    const ch = supabase.channel(`duel-chat-${challengeId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "duel_messages", filter: `challenge_id=eq.${challengeId}` },
        (p) => setMsgs((m) => m.some((x) => x.id === (p.new as Msg).id) ? m : [...m, p.new as Msg]))
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [challengeId, user]);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [msgs]);

  const send = async (body: string) => {
    const b = body.trim().slice(0, 280);
    if (!b || !user || sending) return;
    setSending(true);
    const { data, error } = await supabase.from("duel_messages" as any)
      .insert({ challenge_id: challengeId, body: b } as any).select("id, sender_id, body, created_at").single();
    setSending(false);
    if (error) return;
    setText("");
    setMsgs((m) => m.some((x) => x.id === (data as any).id) ? m : [...m, data as any as Msg]);
  };

  if (!user) return null;

  const bubble = (m: Msg) => {
    const mine = m.sender_id === user.id;
    const st = stickerOf(m.body);
    if (st && STICKERS[st]) {
      return (
        <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
          <span className={`flex flex-col items-center rounded-xl border px-3 py-2 ${mine ? "border-neon-yellow/40 bg-neon-yellow/10" : "border-primary/30 bg-primary/10"}`}>
            <span className="text-3xl leading-none">{STICKERS[st].icon}</span>
            <span className="mt-1 font-display text-[9px] tracking-widest text-neon-yellow">{STICKERS[st].label}</span>
          </span>
        </div>
      );
    }
    return (
      <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
        <span className={`max-w-[80%] break-words rounded-lg px-2.5 py-1.5 text-sm ${
          mine ? "bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/30"
               : "bg-primary/10 text-foreground border border-primary/20"}`}>
          {m.body}
        </span>
      </div>
    );
  };

  const sendForm = (inputClass: string, buttonClass: string) => (
    <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex gap-2">
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder="Talk some trash…"
        className={inputClass} />
      <Button type="submit" size="icon" disabled={!text.trim() || sending} className={buttonClass} aria-label="Send">
        <Send className="h-4 w-4" />
      </Button>
    </form>
  );

  // Slim variant: no card chrome, no header, no quick-reply chips.
  if (minimal) {
    return (
      <div className="space-y-1.5 text-left">
        {msgs.length > 0 && (
          <div ref={listRef} className="max-h-24 overflow-y-auto scrollbar-hide space-y-1 rounded-lg bg-muted/20 p-2">
            {msgs.map(bubble)}
          </div>
        )}
        {sendForm(
          "min-w-0 flex-1 rounded-lg border border-border/50 bg-background/60 px-3 py-1.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-neon-yellow/50 focus:outline-none",
          "h-8 w-8 shrink-0 bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
        )}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl gradient-card neon-border ${compact ? "p-3" : "p-4"} space-y-2 text-left`}>
      <p className="flex items-center gap-1.5 font-display text-[10px] tracking-widest text-neon-yellow">
        <MessageSquare className="h-3.5 w-3.5" /> DUEL CHAT{opponentName ? ` · vs @${opponentName}` : ""}
      </p>
      <div ref={listRef} className={`${compact ? "h-32" : "h-44"} overflow-y-auto scrollbar-hide space-y-1.5 rounded-lg bg-muted/20 p-2`}>
        {msgs.length === 0 && (
          <p className="pt-6 text-center text-xs text-muted-foreground">No words yet. Throw the first jab.</p>
        )}
        {msgs.map(bubble)}
      </div>
      <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
        {owned.map((k) => (
          <button key={k} onClick={() => send(`:sticker:${k}:`)} disabled={sending} aria-label={`Send ${STICKERS[k].label} sticker`}
            className="shrink-0 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-base hover:bg-primary/20">
            {STICKERS[k].icon}
          </button>
        ))}
        {QUICK.map((q) => (
          <button key={q} onClick={() => send(q)} disabled={sending}
            className="shrink-0 rounded-full border border-neon-yellow/30 bg-neon-yellow/10 px-2.5 py-1 font-display text-[10px] tracking-wider text-neon-yellow hover:bg-neon-yellow/20">
            {q}
          </button>
        ))}
      </div>
      {sendForm(
        "min-w-0 flex-1 rounded-lg border border-border/50 bg-background/60 px-3 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-neon-yellow/50 focus:outline-none",
        "shrink-0 bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/40 hover:bg-neon-yellow/30"
      )}
    </div>
  );
}
