/**
 * Safe DOM Builders & UI Utilities (Zero innerHTML with untrusted data)
 */

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'className') {
      node.className = String(value);
    } else if (key === 'text') {
      node.textContent = String(value);
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dk, dv] of Object.entries(value)) {
        if (dv !== null && dv !== undefined) node.dataset[dk] = String(dv);
      }
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(value));
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      node.appendChild(child);
    }
  }
  return node;
}

export function clear(node) {
  if (node) node.replaceChildren();
}

export function formatRuntime(minutes) {
  const m = Number(minutes) || 0;
  if (m <= 0) return '—';
  const hrs = Math.floor(m / 60);
  const rem = m % 60;
  return hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
}

export function resolveAssetUrl(rawPath) {
  if (!rawPath) return '';
  if (/^https?:\/\//i.test(rawPath)) return rawPath;
  if (rawPath.startsWith('/src/assets/images/')) {
    return rawPath.replace('/src/assets/images/', '/assets/images/');
  }
  return rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
}

export function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function showToast(message, type = 'info') {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const toast = el('div', {
    className: type === 'error' ? 'toast toast--error' : 'toast',
    text: message,
  });
  region.appendChild(toast);
  window.setTimeout(() => {
    toast.remove();
  }, 3600);
}

/**
 * Builds an accessible 1–5 star rating control using native <button> elements.
 */
export function createStarRatingControl({
  filmTitle,
  currentRating = 0,
  onSelect,
  disabled = false,
}) {
  let active = Number(currentRating) || 0;
  let hover = 0;

  const container = el('div', {
    className: 'star-row',
    role: 'group',
    'aria-label': `Rate ${filmTitle}`,
  });

  const buttons = [];

  const paint = () => {
    const level = hover || active;
    buttons.forEach((btn, idx) => {
      const filled = idx + 1 <= level;
      btn.classList.toggle('is-filled', filled);
      btn.setAttribute('aria-pressed', String(idx + 1 === active));
      btn.textContent = filled ? '★' : '☆';
    });
  };

  for (let star = 1; star <= 5; star += 1) {
    const btn = el('button', {
      type: 'button',
      className: 'star-btn',
      disabled,
      'aria-label': `Rate ${filmTitle} ${star} out of 5 stars`,
      onMouseenter: () => {
        hover = star;
        paint();
      },
      onMouseleave: () => {
        hover = 0;
        paint();
      },
      onClick: () => {
        active = star;
        paint();
        if (typeof onSelect === 'function') onSelect(star);
      },
    });
    buttons.push(btn);
    container.appendChild(btn);
  }

  paint();
  return container;
}
