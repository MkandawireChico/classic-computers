"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string; products?: SuggestedProduct[] };
type SuggestedProduct = {
  name: string;
  slug: string;
  price: number;
  inventoryStatus: string;
  condition: string;
  specifications?: Array<{ name: string; value: string | number; unit?: string | null }>;
};

const QUICK_PROMPTS = [
  "Find a laptop within my budget",
  "What payment methods do you accept?",
  "What is your returns policy?",
  "How do rentals work?",
  "I need help with a repair",
];

function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-MW", {
    style: "currency",
    currency: "MWK",
    maximumFractionDigits: 0,
  }).format(value);
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    in_stock: "In stock",
    low_stock: "Low stock",
    out_of_stock: "Out of stock",
    discontinued: "Discontinued",
    coming_soon: "Coming soon",
    not_confirmed: "Stock not confirmed",
  };
  return labels[status] ?? "Stock not confirmed";
}

function renderAssistantContent(content: string, onNavigate: () => void): ReactNode {
  const pattern = /\[([^\]]+)\]\((\/(?!\/)[^\s)]*|https:\/\/[^\s)]+)\)/g;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(content)) !== null) {
    if (match.index > cursor) nodes.push(content.slice(cursor, match.index));
    const label = match[1];
    const href = match[2];
    if (href && href.startsWith("/") && !href.startsWith("//")) {
      nodes.push(
        <Link key={key++} href={href} onClick={onNavigate} className="font-semibold text-brand-800 underline underline-offset-2 hover:text-brand-950">
          {label}
        </Link>,
      );
    } else if (href && href.startsWith("https://")) {
      nodes.push(
        <a key={key++} href={href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} className="font-semibold text-brand-800 underline underline-offset-2 hover:text-brand-950">
          {label}
        </a>,
      );
    } else {
      nodes.push(match[0]);
    }
    cursor = pattern.lastIndex;
  }

  if (cursor < content.length) nodes.push(content.slice(cursor));
  return nodes;
}

export function StorefrontAssistant({ logoUrl }: { logoUrl?: string | null }) {
  const pathname = usePathname() ?? "/";
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Hello! I’m the Classic Computers assistant. Ask about products, payments, delivery, returns, warranties, rentals, repairs, student deals or orders.",
    },
  ]);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending, isOpen]);

  // A route change means the visitor has followed a link. Always dismiss the
  // assistant so the destination page is not left underneath the chat panel.
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Lock the document itself while the assistant is open. The conversation
  // remains the only scrollable region, including on touch devices.
  useEffect(() => {
    if (!isOpen) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    const previousOverscroll = document.body.style.overscrollBehavior;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
      document.body.style.overscrollBehavior = previousOverscroll;
    };
  }, [isOpen]);

  async function sendMessage(value: string) {
    const content = value.trim();
    if (!content || isSending) return;

    const nextMessages = [...messages, { role: "user" as const, content }].slice(-20);
    setMessages(nextMessages);
    setDraft("");
    setError(null);
    setIsSending(true);

    try {
      const response = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages, pagePath: pathname }),
      });
      const responseText = await response.text();
      let data: { error?: string; message?: string; products?: SuggestedProduct[] };
      try {
        data = JSON.parse(responseText) as typeof data;
      } catch {
        console.error("Chat support returned a non-JSON response:", response.status, responseText.slice(0, 500));
        setError(`Chat support returned an unexpected response (HTTP ${response.status}). Please try again or contact our team.`);
        return;
      }
      if (!response.ok) {
        setError(data.error ?? `Chat support is temporarily unavailable (HTTP ${response.status}). Please contact our team.`);
        return;
      }
      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: typeof data.message === "string" ? data.message : "I could not prepare a response. Please contact our team for help.",
        products: data.products ?? [],
      };
      setMessages((current) => [...current, assistantMessage].slice(-20));
    } catch {
      setError("We could not reach chat support. Please try again or contact our team.");
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function startNewChat() {
    setMessages([{
      role: "assistant",
      content: "Hello! I’m the Classic Computers assistant. Ask about products, payments, delivery, returns, warranties, rentals, repairs, student deals or orders.",
    }]);
    setError(null);
    setDraft("");
  }

  return (
    <>
      {isOpen ? (
        <button
          type="button"
          aria-label="Close chat and return to the page"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-[89] cursor-default bg-slate-950/45 backdrop-blur-[2px]"
        />
      ) : null}

      {isOpen ? (
        <section
          role="dialog"
          aria-label="Classic Computers chat assistant"
          className="fixed inset-0 z-[90] flex h-[100dvh] flex-col overflow-hidden border border-sky-100 bg-white shadow-[0_24px_70px_-28px_rgba(15,55,85,0.28)] sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(680px,calc(100dvh-3rem))] sm:w-[390px] sm:rounded-3xl"
        >
          <header className="flex items-center justify-between gap-3 border-b border-sky-100 bg-[#edf7fd] px-4 py-4 text-slate-900">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sky-100 bg-white px-1 shadow-sm">{logoUrl ? <Image src={logoUrl} alt="Classic Computers logo" fill sizes="56px" className="object-contain p-1" /> : <span className="text-[9px] font-extrabold leading-tight text-brand-800">CLASSIC<br />COMPUTERS</span>}</div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">Classic Computers</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Website assistant
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button type="button" onClick={startNewChat} aria-label="Start a new chat" title="New chat" className="rounded-xl p-2 text-slate-600 transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M7 4 4 7l3 3M17 14l3 3-3 3M20 17H4" /></svg>
              </button>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Close chat" className="rounded-xl p-2 text-slate-600 transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-[#f8fbfe] px-3 py-4 sm:px-4" aria-live="polite">
            {messages.map((message, index) => (
              <div key={index} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={message.role === "user" ? "max-w-[88%] rounded-2xl rounded-br-md bg-brand-700 px-3.5 py-3 text-sm leading-6 text-white shadow-sm" : "max-w-[92%] rounded-2xl rounded-bl-md border border-sky-100 bg-white px-3.5 py-3 text-sm leading-6 text-slate-700 shadow-[0_3px_12px_-8px_rgba(15,55,85,0.2)]"}>
                  <p className={message.role === "user" ? "whitespace-pre-wrap text-white" : "whitespace-pre-wrap text-slate-700"}>{message.role === "assistant" ? renderAssistantContent(message.content, () => setIsOpen(false)) : message.content}</p>
                  {message.role === "assistant" && message.products?.length ? (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Matching products</p>
                      {message.products.map((product) => (
                        <Link key={product.slug} href={"/product/" + product.slug} onClick={() => setIsOpen(false)} className="block rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-brand-300 hover:bg-white">
                          <span className="block text-sm font-semibold leading-5 text-slate-900">{product.name}</span>
                          <span className="mt-1 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-brand-800">{formatMoney(product.price)}</span>
                            <span className="text-[11px] font-medium text-slate-500">{statusLabel(product.inventoryStatus)}</span>
                          </span>
                          {product.specifications?.length ? (
                            <span className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-200 pt-2">
                              {product.specifications.slice(0, 4).map((spec, specIndex) => (
                                <span key={specIndex} className="min-w-0 text-[11px] leading-4 text-slate-600">
                                  <span className="font-semibold text-slate-700">{spec.name}: </span>{spec.value}{spec.unit ? " " + spec.unit : ""}
                                </span>
                              ))}
                            </span>
                          ) : null}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {messages.length === 1 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK_PROMPTS.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => void sendMessage(prompt)} className="rounded-full border border-sky-200 bg-white px-3 py-2 text-xs font-semibold text-brand-800 shadow-sm transition hover:border-brand-400 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}

            {isSending ? (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md border border-sky-100 bg-white px-4 py-3 text-xs text-slate-500 shadow-sm">
                  <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" /><span>Preparing a reply…</span></span>
                </div>
              </div>
            ) : null}

            {error ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="text-amber-900">{error}</p>
                <Link href="/contact" className="mt-2 inline-flex font-bold text-brand-800 underline underline-offset-2">Contact our team</Link>
              </div>
            ) : null}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-sky-100 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <Link href="/contact" onClick={() => setIsOpen(false)} className="text-xs font-semibold text-brand-800 hover:text-brand-900">Talk to our team</Link>
              <span className="text-[10px] text-slate-400">Replies are AI-assisted</span>
            </div>
            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <label className="sr-only" htmlFor="classic-chat-message">Your message</label>
              <input
                id="classic-chat-message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={1200}
                placeholder="Ask us anything about Classic Computers…"
                className="min-h-11 min-w-0 flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-100"
                disabled={isSending}
              />
              <button type="submit" disabled={isSending || !draft.trim()} aria-label="Send message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" /></svg>
              </button>
            </form>
          </div>
        </section>
      ) : null}

      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open chat assistant"
          aria-expanded={false}
          className="fixed bottom-4 right-4 z-[91] flex h-14 items-center gap-2 rounded-full bg-brand-700 px-4 text-white shadow-[0_12px_30px_-12px_rgba(8,114,178,0.55)] transition hover:-translate-y-0.5 hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 sm:bottom-6 sm:right-6"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.1a8.5 8.5 0 1 1 16.1-4.4Z" /><path d="M8 11h8M8 15h5" /></svg>
          <span className="text-sm font-bold">Ask us</span>
        </button>
      ) : null}
    </>
  );
}
