import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Menu, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();

  const navLinks = [
    { label: 'Repositories', href: '/repositories' },
    { label: 'Issues', href: '/issues' },
    { label: 'AI Workflow', href: '/ai-assistant' },
    { label: 'Testing Lab', href: '/testing-lab' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[#050505]/95 border-b border-[#292929]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <div className="w-6 h-6 rounded bg-[#151515] border border-[#292929] flex items-center justify-center">
            <Compass className="w-3.5 h-3.5 text-[#F5F5F5]" aria-hidden="true" />
          </div>
          <span className="text-xs sm:text-sm font-medium tracking-tight text-[#F5F5F5]">
            OpenSource Compass
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className="text-xs text-[#999999] hover:text-[#F5F5F5] transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          {user ? (
            <Link
              to="/dashboard"
              className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-[#F5F5F5] text-[#050505] hover:bg-white transition-colors"
            >
              Open Workspace
            </Link>
          ) : (
            <Link
              to="/login"
              className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-[#F5F5F5] text-[#050505] hover:bg-white transition-colors"
            >
              Sign in with GitHub
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-1.5 rounded text-[#F5F5F5] hover:bg-[#151515] transition-colors"
          aria-label="Open navigation menu"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden px-4 py-3 space-y-1 border-t border-[#292929] bg-[#0B0B0B]">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-xs text-[#999999] hover:text-[#F5F5F5]"
            >
              {item.label}
            </Link>
          ))}
          <Link
            to={user ? '/dashboard' : '/login'}
            onClick={() => setMobileOpen(false)}
            className="inline-block mt-2 px-3 py-1.5 rounded-md text-xs font-medium bg-[#F5F5F5] text-[#050505]"
          >
            {user ? 'Open Workspace' : 'Sign in with GitHub'}
          </Link>
        </div>
      )}
    </header>
  );
}
