import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass, Menu, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  const isLanding = location.pathname === '/';

  const navLinks = [
    { label: 'Repositories', href: '/repositories' },
    { label: 'Issues', href: '/issues' },
    { label: 'AI Agent', href: '/ai-assistant' },
    { label: 'Testing Lab', href: '/testing-lab' },
    ...(isLanding ? [{ label: 'How It Works', href: '#agent-workflow' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 w-full glass-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-9 h-9 rounded-full bg-[#F4EFE8]/10 border border-[#F4EFE8]/20 flex items-center justify-center shadow-[0_0_20px_rgba(240,125,36,0.28)] group-hover:border-[#FFB347]/60 transition">
            <Compass className="w-5 h-5 text-[#FFB347]" aria-hidden="true" />
          </div>
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-[#F4EFE8]">
            OpenSource <span className="text-[#FFB347]">Compass</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((item) =>
            item.href.startsWith('#') ? (
              <a
                key={item.label}
                href={item.href}
                className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C7B9AC] hover:text-[#F4EFE8] transition"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.href}
                className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C7B9AC] hover:text-[#FFB347] transition"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 font-bold rounded-full px-5 py-2 text-xs uppercase tracking-wider bg-[#F4EFE8] text-[#120C08] hover:bg-[#FFB347] transition-all shadow-[0_8px_24px_rgba(240,125,36,0.22)]"
            >
              Open Workspace
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 font-bold rounded-full px-5 py-2 text-xs uppercase tracking-wider bg-[#F4EFE8] text-[#120C08] hover:bg-[#FFB347] transition-all shadow-[0_8px_24px_rgba(240,125,36,0.22)]"
            >
              Launch Agent
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-xl text-[#F4EFE8] hover:bg-white/10 transition"
          aria-label="Open navigation menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden px-4 pb-5 pt-2 space-y-2 border-t border-[#F4EFE8]/10 bg-[#120C08]/95 backdrop-blur-xl">
          {navLinks.map((item) =>
            item.href.startsWith('#') ? (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-xs font-semibold uppercase tracking-widest text-[#F4EFE8]/85 hover:text-[#FFB347]"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.href}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-xs font-semibold uppercase tracking-widest text-[#F4EFE8]/85 hover:text-[#FFB347]"
              >
                {item.label}
              </Link>
            ),
          )}
          <div className="pt-2">
            <Link
              to={user ? '/dashboard' : '/login'}
              onClick={() => setMobileOpen(false)}
              className="block text-center font-bold rounded-full px-5 py-2.5 text-xs uppercase tracking-wider bg-[#F4EFE8] text-[#120C08]"
            >
              {user ? 'Open Workspace' : 'Launch Agent'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
