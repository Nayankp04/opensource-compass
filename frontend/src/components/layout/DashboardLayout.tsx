import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  Compass,
  FlaskConical,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { GradientOrb } from '../animations/GradientOrb';
import { Button } from '../common/Button';
import { Sidebar } from './Sidebar';

export function DashboardLayout({
  title,
  subtitle,
  darkWorkspace = false,
  children,
}: {
  title?: string;
  subtitle?: string;
  darkWorkspace?: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const prefersReduced = useReducedMotion();
  const { user, isDemoMode, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/issues?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <div
      className={`min-h-screen flex relative overflow-x-hidden ${
        darkWorkspace
          ? 'bg-[#11132B] text-slate-100'
          : 'text-[#09090B] dark:text-slate-100'
      }`}
    >
      {/* Subtle glowing spheres behind translucent shell */}
      {!darkWorkspace && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <GradientOrb className="w-[480px] h-[480px] -top-28 right-[8%] absolute opacity-45" variant="purple" />
          <GradientOrb className="w-[420px] h-[420px] bottom-[-90px] left-[20%] absolute opacity-40" variant="cyan" />
        </div>
      )}

      <div className="relative z-20">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Persistent Translucent Glass Header */}
        <header
          className={`sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 ${
            darkWorkspace
              ? 'bg-[#11132B]/85 backdrop-blur-xl border-b border-purple-500/25'
              : 'glass-nav'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-white/70 dark:hover:bg-white/10"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/dashboard" className="lg:hidden flex items-center gap-1.5">
              <Compass className="w-5 h-5 text-[#6D28D9]" />
            </Link>
            <div className="truncate">
              <p className="text-sm sm:text-base font-extrabold truncate">
                {title || `Hello, ${user?.displayName?.split(' ')[0] || 'Developer'}!`}
              </p>
              {subtitle && (
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Rounded-full Translucent Search Pill (matching uploaded image) */}
          <form onSubmit={handleGlobalSearch} className="hidden md:flex items-center flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-[#09090B] dark:text-slate-300 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search repositories, issues, or ask AI..."
                className="w-full pl-10 pr-12 py-2.5 text-xs sm:text-sm text-[#09090B] dark:text-white rounded-full bg-white/85 dark:bg-[#17152D]/85 border border-white dark:border-purple-500/30 shadow-[0_6px_22px_-6px_rgba(109,40,217,0.14)] outline-none focus:border-[#8B5CF6] transition"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#09090B]/70 dark:text-slate-400">
                ⌘ K
              </span>
            </div>
          </form>

          <div className="flex items-center gap-2">
            {isDemoMode && (
              <span
                title="Running in local demo mode because Firebase/AI keys are optional"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/80 dark:bg-amber-500/15 text-[#6D28D9] dark:text-amber-300 border border-white dark:border-amber-500/30 shadow-xs"
              >
                <Sparkles className="w-3 h-3" /> Demo Mode
              </span>
            )}

            <button
              onClick={toggleTheme}
              className="p-2 rounded-full bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/10 hover:scale-105 transition shadow-xs"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#64748B]" />}
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifications((s) => !s);
                  setShowProfileMenu(false);
                }}
                className="p-2 rounded-full bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/10 hover:scale-105 transition shadow-xs relative"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-[#09090B] dark:text-slate-200" />
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-white absolute top-1 right-1" />
              </button>

              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-2 w-76 rounded-3xl glass-card p-4 z-50 text-xs space-y-2.5"
                  >
                    <div className="font-bold text-sm text-[#17152D] dark:text-white">
                      Notifications
                    </div>
                    <div className="p-3 rounded-2xl reading-surface">
                      <p className="font-semibold">Personalized Matching Active</p>
                      <p className="text-[#64748B] dark:text-slate-400 mt-0.5">
                        Open any repository or issue to inspect readiness scores and historical PR evidence.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {user ? (
              <div className="relative">
                <button
                  onClick={() => {
                    setShowProfileMenu((s) => !s);
                    setShowNotifications(false);
                  }}
                  className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-white/80 dark:bg-white/10 border border-white/90 dark:border-white/10 shadow-xs hover:shadow-md transition"
                >
                  <img
                    src={user.avatar || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                    alt={user.displayName || 'Developer avatar'}
                    className="w-7 h-7 rounded-full object-cover border border-[#8B5CF6]/50"
                  />
                  <span className="hidden sm:inline text-xs font-semibold max-w-[100px] truncate">
                    {user.displayName?.split(' ')[0] || 'Developer'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                </button>

                <AnimatePresence>
                  {showProfileMenu && (
                    <motion.div
                      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-52 rounded-3xl glass-card p-2 z-50 text-xs space-y-1"
                    >
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate('/profile');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-2xl hover:bg-white/80 dark:hover:bg-white/10 text-left font-medium"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#8B5CF6]" /> My Profile
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate('/research-evaluation');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-2xl hover:bg-white/80 dark:hover:bg-white/10 text-left font-medium"
                      >
                        <FlaskConical className="w-3.5 h-3.5 text-[#22D3EE]" /> Research Evaluation
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate('/settings');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-2xl hover:bg-white/80 dark:hover:bg-white/10 text-left font-medium"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#64748B]" /> Settings
                      </button>
                      <div className="border-t border-purple-200/60 dark:border-white/10 my-1" />
                      <button
                        onClick={async () => {
                          setShowProfileMenu(false);
                          await logout();
                          navigate('/');
                          toast.success('Signed out');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-2xl hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 text-left font-medium"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Log in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Sign up</Button>
                </Link>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
