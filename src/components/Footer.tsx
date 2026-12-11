import { Moon, Sun } from 'lucide-react';

interface FooterProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

const LEGAL_LINKS = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Cookie Policy', href: '/cookies' },
  { label: 'Terms of Service', href: '/terms' },
  { label: 'About & Credits', href: '/about' },
  { label: 'Contact', href: '/contact' },
  { label: 'Accessibility', href: '/accessibility' },
  { label: 'Admin Portal', href: '/admin' },
];

export function Footer({ theme, onToggleTheme, onNavigate }: FooterProps) {
  const handleClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    e.preventDefault();
    onNavigate(href);
  };

  return (
    <footer className="mt-24 border-t border-[#DDD7CC] bg-[#EFECE5] text-[#5E5A53] dark:border-[#2B518A] dark:bg-[#0C2142] dark:text-[#BFD2EA]">
      <div className="mx-auto max-w-7xl px-6 py-14 lg:px-10">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <a
              href="/"
              onClick={(e) => handleClick(e, '/')}
              className="font-editorial text-2xl font-semibold text-[#161514] dark:text-[#F3F1EC]"
            >
              watchlistd
            </a>
            <p className="mt-3 max-w-sm font-editorial text-base italic leading-relaxed">
              &ldquo;All those moments will be lost in time, like tears in
              rain.&rdquo;
              <span className="mt-1.5 block font-sans text-xs not-italic tracking-[0.12em] text-[#8C6834] dark:text-[#E6C690]">
                — Blade Runner (1982)
              </span>
            </p>
          </div>

          <div className="md:col-span-4">
            <h2 className="font-sans text-xs font-medium tracking-[0.14em] text-[#161514] dark:text-[#F3F1EC]">
              Governance &amp; Information
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => handleClick(e, link.href)}
                    className="underline-offset-4 transition-colors hover:text-[#161514] hover:underline dark:hover:text-[#F3F1EC]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 md:flex md:flex-col md:items-end">
            <h2 className="font-sans text-xs font-medium tracking-[0.14em] text-[#161514] dark:text-[#F3F1EC]">
              Appearance
            </h2>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="mt-4 inline-flex items-center gap-2.5 border border-[#DDD7CC] bg-[#F7F4EE] px-4 py-2 text-xs font-medium text-[#161514] transition-colors hover:border-[#8C6834] dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
            >
              {theme === 'dark' ? (
                <>
                  <Sun aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Light Archive</span>
                </>
              ) : (
                <>
                  <Moon aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Cobalt Screening</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-12 border-t border-[#DDD7CC] pt-6 text-xs dark:border-[#2B518A]">
          <p>© {new Date().getFullYear()} watchlistd. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
