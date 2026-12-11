import { ExternalLink, MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import type {
  ChatMessageRecord,
  ChatPageContext,
  UserAccount,
} from '../types';

interface CinemaConciergeDrawerProps {
  user: UserAccount | null;
  pageContext: ChatPageContext | null;
}

const DEFAULT_PROMPTS = [
  'Which film won the Palme d’Or at the most recent Cannes Film Festival?',
  'Suggest a thoughtful double feature to pair with Wong Kar-wai’s In the Mood for Love.',
  'Compare Stanley Kubrick’s and Denis Villeneuve’s approach to science fiction.',
];

function getHostname(uri: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./, '');
  } catch {
    return uri;
  }
}

export function CinemaConciergeDrawer({
  user,
  pageContext,
}: CinemaConciergeDrawerProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setHistoryLoaded(true);
      return;
    }
    api
      .getChatHistory()
      .then((res) => {
        if (!cancelled) {
          setMessages(res.messages);
          setHistoryLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setHistoryLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open]);

  const starterPrompts = pageContext?.movieTitle
    ? [
        `Tell me about the critical legacy and production context of ${pageContext.movieTitle}.`,
        `Suggest two companion films to watch after ${pageContext.movieTitle}.`,
        ...DEFAULT_PROMPTS.slice(0, 1),
      ]
    : DEFAULT_PROMPTS;

  const submitMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const priorHistory = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userEntry: ChatMessageRecord = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    setMessages((prev) => [...prev, userEntry]);
    setDraft('');
    setError(null);
    setSending(true);

    try {
      const res = await api.sendChatMessage({
        message: trimmed,
        history: priorHistory,
        pageContext,
      });

      const assistantEntry: ChatMessageRecord = {
        id: `local-model-${Date.now()}`,
        role: 'model',
        content: res.reply,
        sources: res.sources,
      };
      setMessages((prev) => [...prev, assistantEntry]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the Cinema Concierge.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitMessage(draft);
  };

  const handleComposerKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitMessage(draft);
    }
  };

  const handleClearThread = async () => {
    setError(null);
    setMessages([]);
    if (user) {
      try {
        await api.clearChatHistory();
      } catch {
        // non-blocking clear failure
      }
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Cinema Concierge"
          className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2.5 border border-[#8C6834]/50 bg-[#161514] px-4 py-3 text-xs font-medium tracking-wide text-[#F7F4EE] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45)] transition-colors hover:bg-[#2C2A28] whitespace-nowrap dark:border-[#E6C690]/50 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
        >
          <MessageSquare aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>Cinema Concierge</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="concierge-drawer-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-black/45 transition-opacity"
          />

          <aside className="relative z-10 flex h-full w-full max-w-[440px] flex-col border-l border-[#DDD7CC] bg-[#F7F4EE] text-[#161514] shadow-2xl dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC]">
            <header className="border-b border-[#DDD7CC] px-6 py-5 dark:border-[#2B518A]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono-tabular text-[11px] tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
                    Archivist Desk · Search Grounded
                  </p>
                  <h2
                    id="concierge-drawer-title"
                    className="mt-1 font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]"
                  >
                    Cinema Concierge
                  </h2>
                </div>

                <div className="flex items-center gap-1">
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearThread}
                      aria-label="Start new conversation"
                      title="New thread"
                      className="inline-flex h-9 w-9 items-center justify-center border border-transparent text-[#5E5A53] transition-colors hover:border-[#DDD7CC] hover:text-[#161514] dark:text-[#BFD2EA] dark:hover:border-[#2B518A] dark:hover:text-[#F3F1EC]"
                    >
                      <RotateCcw aria-hidden="true" className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close Cinema Concierge"
                    className="inline-flex h-9 w-9 items-center justify-center border border-transparent text-[#5E5A53] transition-colors hover:border-[#DDD7CC] hover:text-[#161514] dark:text-[#BFD2EA] dark:hover:border-[#2B518A] dark:hover:text-[#F3F1EC]"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {pageContext?.movieTitle && (
                <p className="mt-3 border-t border-[#DDD7CC]/70 pt-2.5 text-xs text-[#5E5A53] dark:border-[#2B518A]/70 dark:text-[#BFD2EA]">
                  Viewing:{' '}
                  <span className="font-medium text-[#161514] dark:text-[#F3F1EC]">
                    {pageContext.movieTitle}
                  </span>
                  {pageContext.releaseYear ? ` (${pageContext.releaseYear})` : ''}
                  {pageContext.director ? ` · ${pageContext.director}` : ''}
                </p>
              )}
            </header>

            <div
              role="log"
              aria-live="polite"
              className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
            >
              {historyLoaded && messages.length === 0 && (
                <div className="space-y-5">
                  <p className="text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
                    Inquire about directors, film movements, archival context,
                    double-feature pairings, or recent awards and releases.
                    Answers are grounded with live Google Search citations.
                  </p>

                  <div className="space-y-2">
                    <p className="font-mono-tabular text-[11px] tracking-[0.14em] text-[#8C6834] dark:text-[#E6C690]">
                      Suggested Inquiries
                    </p>
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void submitMessage(prompt)}
                        className="block w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[#161514] transition-colors hover:border-[#8C6834] dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user'
                      ? 'ml-6 border border-[#DDD7CC] bg-[#EFECE5] px-4 py-3 text-sm leading-relaxed text-[#161514] dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]'
                      : 'space-y-2.5 border-b border-[#DDD7CC]/60 pb-5 text-sm leading-relaxed text-[#161514] dark:border-[#2B518A]/60 dark:text-[#F3F1EC]'
                  }
                >
                  <p className="font-mono-tabular text-[10px] tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
                    {msg.role === 'user' ? 'Reader' : 'Archivist'}
                  </p>
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3 border-t border-[#DDD7CC]/70 pt-2.5 dark:border-[#2B518A]/70">
                      <p className="font-mono-tabular text-[10px] tracking-[0.14em] text-[#5E5A53] dark:text-[#BFD2EA]">
                        Search Citations
                      </p>
                      <ol className="mt-1.5 space-y-1">
                        {msg.sources.map((src, idx) => (
                          <li key={src.uri} className="text-xs">
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-baseline gap-1.5 text-[#5E5A53] underline-offset-4 transition-colors hover:text-[#8C6834] hover:underline dark:text-[#BFD2EA] dark:hover:text-[#E6C690]"
                            >
                              <span className="font-mono-tabular text-[11px] text-[#8C6834] dark:text-[#E6C690]">
                                {idx + 1}.
                              </span>
                              <span className="break-words">{src.title}</span>
                              <span className="shrink-0 font-mono-tabular text-[10px] opacity-75">
                                ({getHostname(src.uri)})
                              </span>
                              <ExternalLink
                                aria-hidden="true"
                                className="h-3 w-3 shrink-0 self-center opacity-70"
                              />
                            </a>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="space-y-1 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                  <p className="font-mono-tabular text-[10px] tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
                    Archivist
                  </p>
                  <p>Consulting the archive and Google Search…</p>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="border border-[#A63A32]/50 bg-[#A63A32]/10 p-3.5 text-xs text-[#161514] dark:text-[#F3F1EC]"
                >
                  {error}
                </div>
              )}

              <div ref={endRef} />
            </div>

            <form
              onSubmit={handleFormSubmit}
              className="border-t border-[#DDD7CC] bg-[#EFECE5]/60 p-4 dark:border-[#2B518A] dark:bg-[#0C2142]"
            >
              <label htmlFor="concierge-input" className="sr-only">
                Ask the Cinema Concierge
              </label>
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  id="concierge-input"
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Ask about a film, director, movement, or recent release…"
                  disabled={sending}
                  className="flex-1 resize-none border border-[#DDD7CC] bg-[#F7F4EE] px-3 py-2 text-sm text-[#161514] placeholder:text-[#5E5A53]/75 focus:border-[#8C6834] focus:outline-none disabled:opacity-60 dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:placeholder:text-[#BFD2EA]/75 dark:focus:border-[#E6C690]"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Send inquiry"
                  className="inline-flex h-[58px] items-center justify-center bg-[#161514] px-4 text-xs font-medium text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] disabled:opacity-40 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
                >
                  <Send aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-[11px] text-[#5E5A53] dark:text-[#BFD2EA]">
                {user
                  ? 'Thread persisted to your member ledger.'
                  : 'Sign in to preserve conversation history across sessions.'}
              </p>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
