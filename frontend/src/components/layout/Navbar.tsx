import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass, Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  const isLanding = location.pathname === '/';

  const navLinks = [
    { label: 'Explore', href: '/repositories' },
    { label: 'Issues', href: '/issues' },
    { label: 'AI Assistant', href: '/ai-assistant' },
    { label: 'Modules', href: isLanding ? '#modules' : '/#modules' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full glass-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] flex items-center justify-center shadow-md shadow-[#6D28D9]/25 group-hover:scale-105 transition">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <span className="font-extrabold text-lg tracking-tight text-[#17152D] dark:text-white">
            OpenSource <span className="text-[#5B21B6] dark:text-[#C4B5FD]">Compass</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7">
          {navLinks.map((item) =>
            item.href.startsWith('#') ? (
              <a
                key={item.label}
                href={item.href}
                className="text-sm font-medium text-[#334155] dark:text-slate-200 hover:text-[#17152D] dark:hover:text-[#22D3EE] transition"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.href}
                className="text-sm font-medium text-[#334155] dark:text-slate-200 hover:text-[#17152D] dark:hover:text-[#22D3EE] transition"
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl text-[#64748B] dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 transition"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 font-semibold rounded-full px-4 py-1.5 text-xs bg-gradient-to-r from-[#8B5CF6] via-[#6D5DFB] to-[#6D28D9] text-white shadow-lg shadow-[#6D28D9]/25 hover:brightness-105 transition-all"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-semibold text-[#09090B] dark:text-slate-200 px-3 py-1.5 hover:text-[#6D28D9] transition"
              >
                Log in
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 font-semibold rounded-full px-4 py-1.5 text-xs bg-[#6D28D9] hover:bg-[#5B21B6] text-white shadow-lg shadow-[#6D28D9]/25 transition-all"
              >
                Continue with GitHub
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-xl text-[#17152D] dark:text-white"
          aria-label="Open menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden px-4 pb-4 pt-2 space-y-2 border-t border-white/60 dark:border-purple-500/20 glass-card">
          {navLinks.map((item) =>
            item.href.startsWith('#') ? (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-medium text-[#17152D] dark:text-slate-200"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.href}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-medium text-[#17152D] dark:text-slate-200"
              >
                {item.label}
              </Link>
            )
          )}
          <div className="pt-2 flex gap-2">
            {user ? (
              <Link
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center rounded-full px-4 py-2 text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-full px-4 py-2 text-xs font-semibold border border-[#6D28D9]/25 text-[#09090B] dark:text-white"
                >
                  Log in
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-full px-4 py-2 text-xs font-semibold bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white"
                >
                  Continue with GitHub
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
