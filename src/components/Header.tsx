import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { UserAccount } from '../types';

interface HeaderProps {
  currentPath: string;
  user: UserAccount | null;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'Catalogue', href: '/' },
  { label: 'Recommendations', href: '/recommendations' },
  { label: 'My Ratings', href: '/my-ratings' },
  { label: 'About', href: '/about' },
];

export function Header({ currentPath, user, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navLinks =
    user?.role === 'admin'
      ? [...NAV_LINKS, { label: 'Admin', href: '/admin' }]
      : NAV_LINKS;

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    e.preventDefault();
    setMenuOpen(false);
    onNavigate(href);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#DDD7CC] bg-[#F7F4EE]/95 backdrop-blur-sm dark:border-[#2B518A] dark:bg-[#102B54]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-10">
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="font-editorial text-2xl font-semibold tracking-tight text-[#161514] whitespace-nowrap shrink-0 dark:text-[#F3F1EC]"
        >
          watchlistd
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8"
        >
          {navLinks.map((item) => {
            const active =
              item.href === '/'
                ? currentPath === '/'
                : currentPath.startsWith(item.href);
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.href)}
                aria-current={active ? 'page' : undefined}
                className={`text-sm font-medium whitespace-nowrap shrink-0 underline-offset-8 transition-colors ${
                  active
                    ? 'text-[#161514] underline decoration-[#8C6834] dark:text-[#F3F1EC] dark:decoration-[#E6C690]'
                    : 'text-[#5E5A53] hover:text-[#161514] hover:underline dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href={user ? '/account' : '/login'}
            onClick={(e) => handleLinkClick(e, user ? '/account' : '/login')}
            className="hidden md:inline-flex items-center justify-center bg-[#161514] px-5 py-2 text-xs font-medium tracking-wide text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] whitespace-nowrap shrink-0 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
          >
            {user ? 'Account' : 'Sign In'}
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center text-[#161514] md:hidden dark:text-[#F3F1EC]"
          >
            {menuOpen ? (
              <X aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Menu aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#DDD7CC] bg-[#F7F4EE] px-6 py-4 md:hidden dark:border-[#2B518A] dark:bg-[#102B54]"
        >
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => {
              const active =
                item.href === '/'
                  ? currentPath === '/'
                  : currentPath.startsWith(item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleLinkClick(e, item.href)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-2 text-base font-medium ${
                    active
                      ? 'text-[#8C6834] dark:text-[#E6C690]'
                      : 'text-[#161514] dark:text-[#F3F1EC]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <div className="mt-2 border-t border-[#DDD7CC] pt-3 dark:border-[#2B518A]">
              <a
                href={user ? '/account' : '/login'}
                onClick={(e) => handleLinkClick(e, user ? '/account' : '/login')}
                className="inline-flex w-full items-center justify-center bg-[#161514] px-5 py-3 text-sm font-medium text-[#F7F4EE] dark:bg-[#F3F1EC] dark:text-[#102B54]"
              >
                {user ? 'Account' : 'Sign In'}
              </a>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
