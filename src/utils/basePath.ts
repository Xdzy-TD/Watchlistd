const KNOWN_ROUTE_PREFIXES = [
  '/movie/',
  '/recommendations',
  '/my-ratings',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/account',
  '/privacy',
  '/cookies',
  '/terms',
  '/about',
  '/contact',
  '/accessibility',
  '/admin',
];

export function detectBasePathFromLocation(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return '';

  for (const prefix of KNOWN_ROUTE_PREFIXES) {
    const exactPrefix = prefix.replace(/\/$/, '');
    if (clean === exactPrefix || clean.startsWith(prefix)) {
      return '';
    }
    const idx = clean.indexOf(prefix);
    if (idx > 0) {
      return clean.slice(0, idx);
    }
    const exactIdx = clean.indexOf(exactPrefix);
    if (
      exactIdx > 0 &&
      (clean.length === exactIdx + exactPrefix.length ||
        clean[exactIdx + exactPrefix.length] === '/')
    ) {
      return clean.slice(0, exactIdx);
    }
  }

  // If served directly from a subfolder like /watchlistd/index.html or /watchlistd/xampp-htdocs/index.html
  if (clean.endsWith('/index.html')) {
    const dir = clean.slice(0, -'/index.html'.length);
    return dir === '/' ? '' : dir;
  }

  // Subfolder deployment inside XAMPP htdocs (e.g. /watchlistd or /watchlistd/xampp-htdocs)
  if (clean.startsWith('/') && !clean.includes('.')) {
    return clean;
  }

  return '';
}

let cachedBasePath: string | null = null;

export function getAppBasePath(): string {
  if (cachedBasePath !== null) return cachedBasePath;
  if (typeof window === 'undefined') return '';
  const injected = (window as unknown as { __WATCHLISTD_BASE__?: string })
    .__WATCHLISTD_BASE__;
  if (typeof injected === 'string') {
    cachedBasePath = injected.replace(/\/+$/, '');
    return cachedBasePath;
  }
  cachedBasePath = detectBasePathFromLocation(window.location.pathname);
  return cachedBasePath;
}

export function stripBasePath(fullPath: string, basePath: string): string {
  if (!basePath) return fullPath || '/';
  if (fullPath === basePath || fullPath === `${basePath}/`) return '/';
  if (fullPath.startsWith(`${basePath}/`)) {
    return fullPath.slice(basePath.length);
  }
  if (fullPath.startsWith(`${basePath}?`) || fullPath.startsWith(`${basePath}#`)) {
    return `/${fullPath.slice(basePath.length)}`;
  }
  return fullPath || '/';
}

export function withBasePath(appPath: string, basePath: string): string {
  const normalized = appPath.startsWith('/') ? appPath : `/${appPath}`;
  if (!basePath) return normalized;
  if (normalized === '/') return `${basePath}/`;
  return `${basePath}${normalized}`;
}

export function resolveApiUrl(apiPath: string): string {
  const base = getAppBasePath();
  const normalized = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  return base ? `${base}${normalized}` : normalized;
}

export function resolveAssetUrl(assetPath: string, baseOverride?: string): string {
  if (!assetPath) return assetPath;
  if (/^(https?:|data:|blob:)/i.test(assetPath)) {
    return assetPath;
  }
  const base =
    typeof baseOverride === 'string'
      ? baseOverride.replace(/\/+$/, '')
      : getAppBasePath();
  const normalized = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return base ? `${base}${normalized}` : normalized;
}

