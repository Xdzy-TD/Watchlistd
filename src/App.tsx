import { onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CinemaConciergeDrawer } from './components/CinemaConciergeDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { api } from './lib/api';
import { auth } from './lib/firebase';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/AuthPages';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  AccessibilityPage,
  ContactPage,
  CookiesPage,
  NotFoundPage,
  PrivacyPage,
  TermsPage,
} from './pages/LegalPages';
import { MovieDetailPage } from './pages/MovieDetailPage';
import { MyRatingsPage } from './pages/MyRatingsPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import type { ChatPageContext, UserAccount } from './types';
import {
  getAppBasePath,
  stripBasePath,
  withBasePath,
} from './utils/basePath';
import { parseDirectorFromSearch } from './utils/directorFilter';

function getInitialTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem('watchlistd_theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return 'dark';
}

function getCurrentAppLocation(basePath: string): string {
  const full =
    window.location.pathname + window.location.search + window.location.hash;
  return stripBasePath(full, basePath);
}

export default function App() {
  const basePath = useMemo(() => getAppBasePath(), []);
  const [locationPath, setLocationPath] = useState<string>(() =>
    getCurrentAppLocation(basePath)
  );
  const [user, setUser] = useState<UserAccount | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [movieContext, setMovieContext] = useState<ChatPageContext | null>(
    null
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('watchlistd_theme', theme);
  }, [theme]);

  useEffect(() => {
    const syncMember = () => {
      api
        .me()
        .then((res) => setUser(res.user))
        .catch(() => setUser(null));
    };

    if (!auth) {
      syncMember();
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, () => {
      syncMember();
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setLocationPath(getCurrentAppLocation(basePath));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [basePath]);

  const navigate = useCallback(
    (nextPath: string) => {
      const targetUrl = withBasePath(nextPath, basePath);
      const currentFull =
        window.location.pathname +
        window.location.search +
        window.location.hash;
      if (targetUrl !== currentFull) {
        window.history.pushState({}, '', targetUrl);
        setLocationPath(nextPath);
      }
      const hashIndex = nextPath.indexOf('#');
      if (hashIndex !== -1) {
        const targetId = nextPath.slice(hashIndex + 1);
        window.requestAnimationFrame(() => {
          const el = document.getElementById(targetId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [basePath]
  );

  const replaceLocation = useCallback(
    (nextPath: string) => {
      const targetUrl = withBasePath(nextPath, basePath);
      const currentFull =
        window.location.pathname +
        window.location.search +
        window.location.hash;
      if (targetUrl !== currentFull) {
        window.history.replaceState({}, '', targetUrl);
        setLocationPath(nextPath);
      }
    },
    [basePath]
  );

  const handleSelectMovie = useCallback(
    (movieId: number) => {
      navigate(`/movie/${movieId}`);
    },
    [navigate]
  );

  const handleRatingsCountChange = useCallback((count: number) => {
    setUser((prev) => (prev ? { ...prev, ratings_count: count } : prev));
  }, []);

  const [pathWithoutHash] = locationPath.split('#');
  const [pathname, searchString = ''] = pathWithoutHash.split('?');
  const searchParams = new URLSearchParams(searchString);
  const movieMatch = pathname.match(/^\/movie\/(\d+)$/);

  useEffect(() => {
    let title = 'watchlistd — Curated Cinema Archive & Taste Engine';
    if (pathname === '/recommendations') {
      title = 'Recommendations — watchlistd';
    } else if (pathname === '/my-ratings') {
      title = 'My Ratings — watchlistd';
    } else if (pathname === '/login') {
      title = 'Sign In — watchlistd';
    } else if (pathname === '/register') {
      title = 'Establish Account — watchlistd';
    } else if (pathname === '/account') {
      title = 'Account — watchlistd';
    } else if (pathname === '/privacy') {
      title = 'Privacy Policy — watchlistd';
    } else if (pathname === '/cookies') {
      title = 'Cookie Policy — watchlistd';
    } else if (pathname === '/terms') {
      title = 'Terms of Service — watchlistd';
    } else if (pathname === '/about') {
      title = 'About & Credits — watchlistd';
    } else if (pathname === '/contact') {
      title = 'Contact — watchlistd';
    } else if (pathname === '/accessibility') {
      title = 'Accessibility Statement — watchlistd';
    } else if (pathname === '/admin') {
      title = 'Admin Panel — watchlistd';
    } else if (movieMatch) {
      title = 'Film Accession — watchlistd';
    }
    document.title = title;
  }, [pathname, movieMatch]);

  let content: React.ReactNode;
  if (pathname === '/' || pathname === '') {
    content = (
      <HomePage
        initialDirector={parseDirectorFromSearch(searchString)}
        onSelectMovie={handleSelectMovie}
        onNavigate={navigate}
        onReplaceUrl={replaceLocation}
      />
    );
  } else if (movieMatch) {
    content = (
      <MovieDetailPage
        movieId={Number(movieMatch[1])}
        user={user}
        onNavigate={navigate}
        onSelectMovie={handleSelectMovie}
        onRatingsCountChange={handleRatingsCountChange}
        onMovieContextChange={setMovieContext}
      />
    );
  } else if (pathname === '/recommendations') {
    content = (
      <RecommendationsPage
        user={user}
        onSelectMovie={handleSelectMovie}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/my-ratings') {
    content = (
      <MyRatingsPage
        user={user}
        onNavigate={navigate}
        onSelectMovie={handleSelectMovie}
        onRatingsCountChange={handleRatingsCountChange}
      />
    );
  } else if (pathname === '/login') {
    content = <LoginPage onAuthSuccess={setUser} onNavigate={navigate} />;
  } else if (pathname === '/register') {
    content = <RegisterPage onAuthSuccess={setUser} onNavigate={navigate} />;
  } else if (pathname === '/forgot-password') {
    content = <ForgotPasswordPage onNavigate={navigate} />;
  } else if (pathname === '/reset-password') {
    content = (
      <ResetPasswordPage
        initialToken={searchParams.get('token') ?? ''}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/account') {
    content = (
      <AccountPage
        user={user}
        onUserUpdated={setUser}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/privacy') {
    content = <PrivacyPage />;
  } else if (pathname === '/cookies') {
    content = <CookiesPage />;
  } else if (pathname === '/terms') {
    content = <TermsPage />;
  } else if (pathname === '/about') {
    content = <AboutPage onNavigate={navigate} />;
  } else if (pathname === '/contact') {
    content = <ContactPage />;
  } else if (pathname === '/accessibility') {
    content = <AccessibilityPage />;
  } else if (pathname === '/admin') {
    content = (
      <AdminPage
        user={user}
        onUserChange={setUser}
        onNavigate={navigate}
      />
    );
  } else {
    content = <NotFoundPage onNavigate={navigate} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F4EE] text-[#161514] dark:bg-[#102B54] dark:text-[#F3F1EC]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-[#161514] focus:px-4 focus:py-2 focus:text-xs focus:text-[#F7F4EE] dark:focus:bg-[#F3F1EC] dark:focus:text-[#102B54]"
      >
        Skip to main content
      </a>

      <Header currentPath={pathname} user={user} onNavigate={navigate} />

      <main id="main-content" className="flex-1">
        {content}
      </main>

      <Footer
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onNavigate={navigate}
      />

      <CinemaConciergeDrawer user={user} pageContext={movieContext} />
    </div>
  );
}
