"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { postMessageAction, reportAction } from "@/lib/actions/team";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/action-form";

type Message = { id: string; author_id: string; body: string; created_at: string };

/**
 * Team chat (ARCHITECTURE.md §14): live through Supabase Realtime, visible to
 * the team, its mentor and admins, and every message has a report button
 * (DECISIONS.md #3).
 */
export function TeamChat({
  teamId,
  viewerId,
  initial,
  names: initialNames,
}: {
  teamId: string;
  viewerId: string;
  initial: Message[];
  names: Record<string, string>;
}) {
  const [messages, setMessages] = useState(initial);
  const [names, setNames] = useState(initialNames);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const [reported, setReported] = useState<Set<string>>(new Set());
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`team-chat-${teamId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `team_id=eq.${teamId}` },
        async (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          setNames((prev) => {
            if (prev[msg.author_id]) return prev;
            void supabase.rpc("public_profiles", { p_ids: [msg.author_id] }).then(({ data }) => {
              if (data?.[0]) setNames((p) => ({ ...p, [msg.author_id]: data[0].display_name }));
            });
            return prev;
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [teamId]);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft;
    startSending(async () => {
      const res = await postMessageAction(teamId, body);
      if (res.error) setError(res.error);
      else {
        setError(null);
        setDraft("");
      }
    });
  }

  async function report(id: string) {
    const reason = window.prompt("What's wrong with this message? An admin will review it.");
    if (reason === null) return;
    const res = await reportAction("chat_message", id, reason);
    if (!res.error) setReported((s) => new Set(s).add(id));
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-pencil text-xs">Your mentor and Propel admins can see this chat.</p>
      <ol
        ref={listRef}
        aria-label="Messages"
        className="max-h-[55vh] min-h-48 space-y-3 overflow-y-auto rounded-panel border border-rule bg-paper p-4"
      >
        {messages.length === 0 && (
          <li className="text-pencil text-sm">No messages yet. Say hello to your team.</li>
        )}
        {messages.map((m) => (
          <li key={m.id} className="group flex gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs">
                <span className="font-medium text-graphite">
                  {m.author_id === viewerId ? "You" : (names[m.author_id] ?? "Teammate")}
                </span>{" "}
                <time className="text-pencil" dateTime={m.created_at}>
                  {new Date(m.created_at).toLocaleString([], {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </time>
              </p>
              <p className="text-sm whitespace-pre-wrap text-ink">{m.body}</p>
            </div>
            {m.author_id !== viewerId &&
              (reported.has(m.id) ? (
                <span className="text-pencil self-start text-xs">Reported</span>
              ) : (
                <button
                  type="button"
                  onClick={() => report(m.id)}
                  className="text-pencil self-start rounded-full p-1 opacity-60 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label="Report this message"
                >
                  <Flag className="size-3.5" aria-hidden />
                </button>
              ))}
          </li>
        ))}
      </ol>
      <form onSubmit={send} className="flex gap-2">
        <label htmlFor="chat-draft" className="sr-only">
          Message
        </label>
        <input
          id="chat-draft"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write to your team"
          className={inputClass}
          maxLength={2000}
          autoComplete="off"
        />
        <Button type="submit" disabled={sending || !draft.trim()}>
          Send
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
