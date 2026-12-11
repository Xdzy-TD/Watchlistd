/**
 * Minimalist Member Authentication View — Sign In, Create Account & Recovery
 */
import { api } from '../api.js';
import { clear, el, showToast } from '../dom.js';
import { signInWithGooglePopup, signOutFirebase } from '../firebase-auth.js';
import { clearGuestRatings, setAuthSession, state } from '../state.js';

async function migrateGuestRatingsToServer() {
  const entries = Object.values(state.guestRatings);
  if (entries.length === 0) return;
  let migrated = 0;
  for (const item of entries) {
    try {
      await api.saveRating(item.movie_id, item.rating);
      migrated += 1;
    } catch {
      // ignore individual migration issues
    }
  }
  if (migrated > 0) {
    clearGuestRatings();
    showToast(`Saved ${migrated} rating${migrated === 1 ? '' : 's'} to your account.`);
  }
}

function createGoogleMarkSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const paths = [
    ['#4285F4', 'M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z'],
    ['#34A853', 'M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z'],
    ['#FBBC05', 'M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z'],
    ['#EA4335', 'M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z'],
  ];
  for (const [fill, d] of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('fill', fill);
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

export function mountAuthView(root, navigate) {
  clear(root);

  let mode = 'login'; // 'login' | 'register' | 'reset'
  let message = null;

  const container = el('div', { className: 'container' });
  const shell = el('section', { className: 'auth-shell', 'aria-labelledby': 'auth-heading' });
  container.appendChild(shell);
  root.appendChild(container);

  function render() {
    clear(shell);

    if (state.user) {
      const providerNote = state.user.auth_provider === 'google' ? 'Google Account' : 'Email Account';
      shell.append(
        el('h1', { id: 'auth-heading', className: 'display-title', style: 'font-size:2.1rem; margin:0 0 0.45rem', text: state.user.display_name }),
        el('p', { style: 'color:var(--text-secondary); margin:0 0 1.75rem; font-size:0.9rem', text: `${state.user.email} · ${providerNote}` }),
        el('div', { className: 'hero-actions' }, [
          el('button', { type: 'button', className: 'btn btn--primary btn--sm', text: 'My Ratings', onClick: () => navigate('#/ratings') }),
          el('button', { type: 'button', className: 'btn btn--outline btn--sm', text: 'Reviews', onClick: () => navigate('#/reviews') }),
          el('button', {
            type: 'button',
            className: 'btn btn--danger btn--sm',
            text: 'Sign Out',
            onClick: async () => {
              try {
                await Promise.allSettled([api.logout(), signOutFirebase()]);
              } finally {
                setAuthSession({ user: null, csrfToken: null, sessionToken: null });
                showToast('Signed out.');
                render();
              }
            },
          }),
        ])
      );
      return;
    }

    const tabs = el('div', { className: 'tab-strip', role: 'tablist', 'aria-label': 'Account access mode' }, [
      el('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(mode === 'login'),
        className: `tab-btn${mode === 'login' ? ' is-active' : ''}`,
        text: 'Sign In',
        onClick: () => { mode = 'login'; message = null; render(); },
      }),
      el('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(mode === 'register'),
        className: `tab-btn${mode === 'register' ? ' is-active' : ''}`,
        text: 'Create Account',
        onClick: () => { mode = 'register'; message = null; render(); },
      }),
      el('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(mode === 'reset'),
        className: `tab-btn${mode === 'reset' ? ' is-active' : ''}`,
        text: 'Reset Password',
        onClick: () => { mode = 'reset'; message = null; render(); },
      }),
    ]);

    shell.append(
      el('h1', {
        id: 'auth-heading',
        className: 'display-title',
        style: 'font-size:2.1rem; margin:0 0 0.4rem',
        text: mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Reset password',
      }),
      el('p', {
        style: 'font-family:var(--font-display); font-style:italic; font-size:1.08rem; color:var(--text-muted); margin:0 0 1.4rem',
        text: '“Here’s looking at you, kid.”',
      }),
      tabs
    );

    if (message) {
      shell.appendChild(
        el('div', {
          className: `alert ${message.type === 'error' ? 'alert--error' : 'alert--success'}`,
          role: 'alert',
          text: message.text,
        })
      );
    }

    if (mode === 'login' || mode === 'register') {
      const googleBtn = el('button', {
        type: 'button',
        className: 'google-auth-btn',
        onClick: async () => {
          message = null;
          googleBtn.disabled = true;
          try {
            await signInWithGooglePopup();
            const session = await api.getMe();
            if (!session?.user) {
              throw new Error('Could not establish your watchlistd profile after Google Sign-In.');
            }
            setAuthSession({ user: session.user, csrfToken: session.csrfToken, sessionToken: null });
            await migrateGuestRatingsToServer();
            showToast(`Signed in as ${session.user.display_name}.`);
            navigate('#/recommendations');
          } catch (err) {
            message = { type: 'error', text: err.message || 'Google Sign-In failed.' };
            render();
          } finally {
            googleBtn.disabled = false;
          }
        },
      }, [
        createGoogleMarkSvg(),
        el('span', { text: 'Continue with Google' }),
      ]);

      shell.append(
        googleBtn,
        el('div', { className: 'auth-divider' }, [
          el('span', { text: mode === 'login' ? 'or sign in with email' : 'or create an email account' }),
        ])
      );
    }

    if (mode === 'login') {
      const emailInput = el('input', { id: 'login-email', type: 'text', className: 'field-input', required: true, autocomplete: 'username', placeholder: 'you@example.com' });
      const passInput = el('input', { id: 'login-password', type: 'password', className: 'field-input', required: true, autocomplete: 'current-password', placeholder: 'Password' });
      const submitBtn = el('button', { type: 'submit', className: 'btn btn--primary', text: 'Sign In' });

      const form = el('form', {
        className: 'form-stack',
        onSubmit: async (e) => {
          e.preventDefault();
          message = null;
          submitBtn.disabled = true;
          try {
            const res = await api.login(emailInput.value.trim(), passInput.value);
            setAuthSession({ user: res.user, csrfToken: res.csrfToken, sessionToken: res.sessionToken });
            await migrateGuestRatingsToServer();
            showToast(`Welcome back, ${res.user.display_name}.`);
            navigate('#/recommendations');
          } catch (err) {
            message = { type: 'error', text: err.message || 'Sign-in failed.' };
            render();
          } finally {
            submitBtn.disabled = false;
          }
        },
      }, [
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'login-email', text: 'Email' }),
          emailInput,
        ]),
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'login-password', text: 'Password' }),
          passInput,
        ]),
        submitBtn,
      ]);
      shell.appendChild(form);
    } else if (mode === 'register') {
      const nameInput = el('input', { id: 'reg-name', type: 'text', className: 'field-input', required: true, minlength: '2', placeholder: 'Your name' });
      const emailInput = el('input', { id: 'reg-email', type: 'email', className: 'field-input', required: true, autocomplete: 'email', placeholder: 'you@example.com' });
      const passInput = el('input', { id: 'reg-password', type: 'password', className: 'field-input', required: true, minlength: '8', autocomplete: 'new-password', placeholder: 'At least 8 characters' });
      const ageCheckbox = el('input', { id: 'reg-age', type: 'checkbox', required: true });
      const submitBtn = el('button', { type: 'submit', className: 'btn btn--primary', text: 'Create Account' });

      const form = el('form', {
        className: 'form-stack',
        onSubmit: async (e) => {
          e.preventDefault();
          message = null;
          if (!ageCheckbox.checked) {
            message = { type: 'error', text: 'Please confirm you meet the age requirement.' };
            render();
            return;
          }
          submitBtn.disabled = true;
          try {
            const res = await api.register({
              displayName: nameInput.value.trim(),
              email: emailInput.value.trim(),
              password: passInput.value,
              ageConfirmed: true,
            });
            setAuthSession({ user: res.user, csrfToken: res.csrfToken, sessionToken: res.sessionToken });
            await migrateGuestRatingsToServer();
            showToast(`Welcome, ${res.user.display_name}.`);
            navigate('#/recommendations');
          } catch (err) {
            message = { type: 'error', text: err.message || 'Unable to create account.' };
            render();
          } finally {
            submitBtn.disabled = false;
          }
        },
      }, [
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'reg-name', text: 'Name' }),
          nameInput,
        ]),
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'reg-email', text: 'Email' }),
          emailInput,
        ]),
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'reg-password', text: 'Password' }),
          passInput,
        ]),
        el('label', { className: 'checkbox-row', for: 'reg-age' }, [
          ageCheckbox,
          el('span', { text: 'I confirm I am at least 18 years old or registering with guardian consent.' }),
        ]),
        submitBtn,
      ]);
      shell.appendChild(form);
    } else {
      const emailInput = el('input', { id: 'reset-email', type: 'email', className: 'field-input', required: true, placeholder: 'you@example.com' });
      const tokenInput = el('input', { id: 'reset-token', type: 'text', className: 'field-input', placeholder: 'Recovery token' });
      const newPassInput = el('input', { id: 'reset-new-pass', type: 'password', className: 'field-input', minlength: '8', placeholder: 'New password (8+ characters)' });

      const requestForm = el('form', {
        className: 'form-stack',
        onSubmit: async (e) => {
          e.preventDefault();
          try {
            const res = await api.forgotPassword(emailInput.value.trim());
            const tokenNote = res.previewResetToken ? ` Recovery token: ${res.previewResetToken}` : '';
            message = { type: 'success', text: `${res.message}${tokenNote}` };
            render();
          } catch (err) {
            message = { type: 'error', text: err.message };
            render();
          }
        },
      }, [
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'reset-email', text: 'Email' }),
          emailInput,
        ]),
        el('button', { type: 'submit', className: 'btn btn--outline', text: 'Send Recovery Token' }),
      ]);

      const applyForm = el('form', {
        className: 'form-stack',
        style: 'margin-top:1.5rem; padding-top:1.5rem; border-top:1px solid var(--border-hairline)',
        onSubmit: async (e) => {
          e.preventDefault();
          try {
            const res = await api.resetPassword(tokenInput.value.trim(), newPassInput.value);
            mode = 'login';
            message = { type: 'success', text: res.message };
            render();
          } catch (err) {
            message = { type: 'error', text: err.message };
            render();
          }
        },
      }, [
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'reset-token', text: 'Recovery Token' }),
          tokenInput,
        ]),
        el('div', { className: 'field-group' }, [
          el('label', { className: 'field-label', for: 'reset-new-pass', text: 'New Password' }),
          newPassInput,
        ]),
        el('button', { type: 'submit', className: 'btn btn--primary', text: 'Reset Password' }),
      ]);

      shell.append(requestForm, applyForm);
    }
  }

  render();
}
