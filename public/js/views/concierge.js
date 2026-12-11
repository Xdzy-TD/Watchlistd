/**
 * Slide-Over Cinema Concierge Drawer
 */
import { api } from '../api.js';
import { clear, el, showToast } from '../dom.js';
import { setConciergeOpen, state, subscribe } from '../state.js';

const QUICK_PROMPTS = [
  'Pair a classic noir with a modern neo-noir for a double feature.',
  'Which film quotes best capture the spirit of Wong Kar-wai?',
  'Recommend three slow-burn masterpieces for a quiet evening.',
];

export function initConciergeDrawer() {
  const backdrop = document.getElementById('concierge-backdrop');
  const drawer = document.getElementById('concierge-drawer');
  if (!backdrop || !drawer) return;

  let sending = false;
  let historyLoadedForUser = null;

  backdrop.addEventListener('click', () => setConciergeOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.conciergeOpen) setConciergeOpen(false);
  });

  async function syncHistoryIfSignedIn() {
    const uid = state.user?.id || null;
    if (uid && historyLoadedForUser !== uid) {
      historyLoadedForUser = uid;
      try {
        const res = await api.getChatHistory();
        if (Array.isArray(res.messages) && res.messages.length > 0) {
          state.chatMessages = res.messages;
          renderDrawer();
        }
      } catch {
        // ignore
      }
    }
  }

  async function sendMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text || sending) return;
    sending = true;

    const historySnapshot = state.chatMessages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    state.chatMessages.push({
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      sources: [],
    });
    renderDrawer();

    try {
      const res = await api.sendChat({
        message: text,
        history: historySnapshot,
        pageContext: state.activeFilmContext,
      });
      state.chatMessages.push({
        id: `m-${Date.now()}`,
        role: 'model',
        content: res.reply,
        sources: Array.isArray(res.sources) ? res.sources : [],
      });
    } catch (err) {
      state.chatMessages.push({
        id: `e-${Date.now()}`,
        role: 'model',
        content: err.message || 'Could not complete your question right now.',
        sources: [],
      });
      showToast(err.message || 'Concierge request failed.', 'error');
    } finally {
      sending = false;
      renderDrawer();
    }
  }

  function renderDrawer() {
    backdrop.classList.toggle('is-open', state.conciergeOpen);
    backdrop.setAttribute('aria-hidden', String(!state.conciergeOpen));
    drawer.classList.toggle('is-open', state.conciergeOpen);
    drawer.setAttribute('aria-hidden', String(!state.conciergeOpen));

    clear(drawer);

    const header = el('div', { className: 'drawer-header' }, [
      el('h2', { className: 'display-title', style: 'font-size:1.55rem', text: 'Cinema Concierge' }),
      el('div', { style: 'display:flex; gap:0.45rem; align-items:center' }, [
        state.chatMessages.length > 0
          ? el('button', {
              type: 'button',
              className: 'icon-btn',
              'aria-label': 'Clear conversation history',
              text: 'Clear',
              onClick: async () => {
                state.chatMessages = [];
                if (state.user) {
                  try { await api.clearChatHistory(); } catch { /* ignore */ }
                }
                renderDrawer();
              },
            })
          : null,
        el('button', {
          type: 'button',
          className: 'icon-btn icon-btn--square',
          'aria-label': 'Close Cinema Concierge',
          text: '×',
          onClick: () => setConciergeOpen(false),
        }),
      ]),
    ]);

    const messagesBox = el('div', { className: 'drawer-messages' });

    if (state.activeFilmContext?.movieTitle) {
      messagesBox.appendChild(
        el('div', {
          className: 'alert',
          style: 'margin-bottom:0.25rem; font-size:0.8rem',
          text: `${state.activeFilmContext.movieTitle} (${state.activeFilmContext.releaseYear}) · ${state.activeFilmContext.director}`,
        })
      );
    }

    if (state.chatMessages.length === 0) {
      const prompts = state.activeFilmContext?.movieTitle
        ? [
            `What makes "${state.activeFilmContext.movieTitle}" endure today?`,
            `Suggest three companion films to watch after "${state.activeFilmContext.movieTitle}".`,
            ...QUICK_PROMPTS.slice(0, 1),
          ]
        : QUICK_PROMPTS;

      messagesBox.append(
        el('div', { className: 'chat-bubble chat-bubble--model' }, [
          el('div', { className: 'chat-quote', text: '“Cinema is a matter of what’s in the frame and what’s out.”' }),
          el('div', {
            style: 'color:var(--text-secondary)',
            text: 'Ask about any film, director, quote, or double-feature pairing.',
          }),
          el('div', { className: 'quick-prompts' }, prompts.map((prompt) =>
            el('button', {
              type: 'button',
              className: 'quick-prompt-btn',
              text: prompt,
              onClick: () => sendMessage(prompt),
            })
          )),
        ])
      );
    } else {
      for (const msg of state.chatMessages) {
        const bubble = el('div', {
          className: `chat-bubble ${msg.role === 'user' ? 'chat-bubble--user' : 'chat-bubble--model'}`,
        }, [el('div', { text: msg.content })]);

        if (Array.isArray(msg.sources) && msg.sources.length > 0) {
          const srcBlock = el('div', { className: 'chat-sources' }, [
            el('div', { className: 'kicker', text: 'SOURCES' }),
            ...msg.sources.map((src) =>
              el('a', {
                className: 'chat-source-link',
                href: src.uri,
                target: '_blank',
                rel: 'noopener noreferrer',
                text: `↗ ${src.title}`,
              })
            ),
          ]);
          bubble.appendChild(srcBlock);
        }
        messagesBox.appendChild(bubble);
      }

      if (sending) {
        messagesBox.appendChild(
          el('div', { className: 'chat-bubble chat-bubble--model', text: 'Thinking…' })
        );
      }
    }

    const input = el('input', {
      type: 'text',
      className: 'field-input',
      placeholder: 'Ask about any film, director, or quote…',
      'aria-label': 'Ask the Cinema Concierge',
      disabled: sending,
    });
    const sendBtn = el('button', {
      type: 'submit',
      className: 'btn btn--primary btn--sm',
      disabled: sending,
      text: sending ? '…' : 'Ask',
    });

    const form = el('form', {
      className: 'drawer-form',
      onSubmit: (e) => {
        e.preventDefault();
        const val = input.value;
        input.value = '';
        sendMessage(val);
      },
    }, [input, sendBtn]);

    drawer.append(header, messagesBox, form);
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  subscribe((topic) => {
    if (topic === 'concierge' || topic === 'auth') {
      if (state.conciergeOpen) syncHistoryIfSignedIn();
      renderDrawer();
    }
  });

  renderDrawer();
}
