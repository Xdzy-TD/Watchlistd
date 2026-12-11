/**
 * Minimalist Member Authentication View — Sign In, Create Account & Recovery
 */
import { api } from '../api.js';
import { clear, el, showToast } from '../dom.js';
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
      shell.append(
        el('h1', { id: 'auth-heading', className: 'display-title', style: 'font-size:2.1rem; margin:0 0 0.5rem', text: state.user.display_name }),
        el('p', { style: 'color:var(--text-secondary); margin:0 0 1.75rem; font-size:0.9rem', text: state.user.email }),
        el('div', { className: 'hero-actions' }, [
          el('button', { type: 'button', className: 'btn btn--primary btn--sm', text: 'My Ratings', onClick: () => navigate('#/ratings') }),
          state.user.role === 'admin'
            ? el('button', { type: 'button', className: 'btn btn--outline btn--sm', text: 'Admin', onClick: () => navigate('#/admin') })
            : null,
          el('button', {
            type: 'button',
            className: 'btn btn--danger btn--sm',
            text: 'Sign Out',
            onClick: async () => {
              try {
                await api.logout();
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
            navigate(res.user.role === 'admin' ? '#/admin' : '#/recommendations');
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
