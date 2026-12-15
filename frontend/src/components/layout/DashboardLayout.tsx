import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Compass,
  HelpCircle,
  LogOut,
  Menu,
  Search,
  Settings,
  Share2,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { Sidebar } from './Sidebar';

export function DashboardLayout({
  title,
  subtitle,
  fullBleed = false,
  children,
}: {
  title?: string;
  subtitle?: string;
  darkWorkspace?: boolean;
  fullBleed?: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenu, setOpenMenu] = useState<'workflow' | 'edit' | 'help' | 'profile' | null>(null);

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/issues?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Workspace URL copied');
    } catch {
      toast.success('Ready to share');
    }
  };

  return (
    <div className="min-h-screen flex bg-[#050505] text-[#F5F5F5]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 bg-[#080808]">
        {/* Top Bar matching reference developer workflow editor */}
        <header className="sticky top-0 z-30 h-12 px-3 sm:px-4 bg-[#0B0B0B] border-b border-[#292929] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded hover:bg-[#151515] text-[#F5F5F5]"
              aria-label="Open sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link to="/dashboard" className="lg:hidden flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#F5F5F5]" />
            </Link>

            {/* Menu buttons: Workflow | Edit | Help */}
            <div className="hidden sm:flex items-center gap-1 relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'workflow' ? null : 'workflow')}
                className="px-2.5 py-1 rounded text-xs text-[#CCCCCC] hover:text-[#F5F5F5] hover:bg-[#151515] transition-colors cursor-pointer"
              >
                Workflow
              </button>
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
                className="px-2.5 py-1 rounded text-xs text-[#CCCCCC] hover:text-[#F5F5F5] hover:bg-[#151515] transition-colors cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'help' ? null : 'help')}
                className="px-2.5 py-1 rounded text-xs text-[#CCCCCC] hover:text-[#F5F5F5] hover:bg-[#151515] transition-colors cursor-pointer"
              >
                Help
              </button>

              {openMenu === 'workflow' && (
                <div
                  onMouseLeave={() => setOpenMenu(null)}
                  className="absolute left-0 top-9 w-52 rounded-lg bg-[#111111] border border-[#292929] p-1 z-50 text-xs"
                >
                  <button
                    onClick={() => {
                      setOpenMenu(null);
                      navigate('/ai-assistant');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-[#F5F5F5] cursor-pointer"
                  >
                    Open AI Workflow Canvas
                  </button>
                  <button
                    onClick={() => {
                      setOpenMenu(null);
                      navigate('/repositories');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-[#CCCCCC] cursor-pointer"
                  >
                    Explore Repositories
                  </button>
                  <button
                    onClick={() => {
                      setOpenMenu(null);
                      navigate('/issues');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-[#CCCCCC] cursor-pointer"
                  >
                    Find Matching Issues
                  </button>
                </div>
              )}

              {openMenu === 'edit' && (
                <div
                  onMouseLeave={() => setOpenMenu(null)}
                  className="absolute left-16 top-9 w-48 rounded-lg bg-[#111111] border border-[#292929] p-1 z-50 text-xs"
                >
                  <button
                    onClick={() => {
                      setOpenMenu(null);
                      navigate('/profile');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-[#CCCCCC] cursor-pointer"
                  >
                    Skill Preferences
                  </button>
                  <button
                    onClick={() => {
                      setOpenMenu(null);
                      navigate('/settings');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-[#CCCCCC] cursor-pointer"
                  >
                    AI &amp; Integration Settings
                  </button>
                </div>
              )}

              {openMenu === 'help' && (
                <div
                  onMouseLeave={() => setOpenMenu(null)}
                  className="absolute left-28 top-9 w-60 rounded-lg bg-[#111111] border border-[#292929] p-2.5 z-50 text-xs text-[#999999] space-y-1.5"
                >
                  <p className="font-medium text-[#F5F5F5] flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" /> Workspace Controls
                  </p>
                  <p>Drag node headers to position components, pan/zoom the canvas, and link ports on the AI Workflow screen.</p>
                </div>
              )}
            </div>

            <span className="hidden md:inline-block h-4 w-px bg-[#292929] mx-1" />

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-[#F5F5F5] truncate">
                {title || 'Workspace'}
              </span>
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#151515] border border-[#292929] text-[10px] text-[#999999]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Saved
              </span>
            </div>
          </div>

          {/* Search & Actions */}
          <div className="flex items-center gap-2">
            <form onSubmit={handleGlobalSearch} className="hidden md:flex items-center relative w-56 lg:w-64">
              <Search className="w-3.5 h-3.5 text-[#666666] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search GitHub issues..."
                className="w-full pl-8 pr-2.5 py-1 rounded-md bg-[#111111] border border-[#292929] text-xs text-[#F5F5F5] placeholder:text-[#666666] outline-none focus:border-[#525252]"
              />
            </form>

            <button
              type="button"
              onClick={handleShare}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F5F5F5] text-[#050505] hover:bg-white text-xs font-medium transition-colors cursor-pointer"
            >
              <Share2 className="w-3 h-3" />
              Share
            </button>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#151515] border border-[#292929] hover:border-[#3E3E3E] text-xs cursor-pointer"
                >
                  <img
                    src={user.avatar || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                    alt={user.displayName}
                    className="w-4 h-4 rounded-sm object-cover"
                  />
                  <span className="hidden sm:inline text-[#F5F5F5] max-w-[100px] truncate">
                    @{user.githubUsername || user.displayName}
                  </span>
                  <ChevronDown className="w-3 h-3 text-[#777777]" />
                </button>

                {openMenu === 'profile' && (
                  <div
                    onMouseLeave={() => setOpenMenu(null)}
                    className="absolute right-0 top-9 w-48 rounded-lg bg-[#111111] border border-[#292929] p-1 z-50 text-xs"
                  >
                    <Link
                      to="/profile"
                      onClick={() => setOpenMenu(null)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-[#F5F5F5]"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#999999]" /> Profile
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setOpenMenu(null)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-[#CCCCCC]"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#999999]" /> Settings
                    </Link>
                    <button
                      onClick={async () => {
                        setOpenMenu(null);
                        await logout();
                        navigate('/login');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-[#1B1B1B] text-red-400 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="px-3 py-1 rounded-md bg-[#F5F5F5] text-[#050505] text-xs font-medium hover:bg-white"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        {/* Main Workspace Content */}
        {fullBleed ? (
          <main className="flex-1 flex flex-col min-h-0">{children}</main>
        ) : (
          <main className="flex-1 bg-[#080808] px-4 sm:px-6 lg:px-8 py-6">
            <div className="max-w-7xl mx-auto space-y-6">
              {(title || subtitle) && (
                <div className="pb-4 border-b border-[#292929]">
                  {title && (
                    <h1 className="text-lg font-medium text-[#F5F5F5] tracking-tight">{title}</h1>
                  )}
                  {subtitle && (
                    <p className="text-xs text-[#999999] mt-1">{subtitle}</p>
                  )}
                </div>
              )}
              {children}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
