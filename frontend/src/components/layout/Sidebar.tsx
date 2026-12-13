import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  FlaskConical,
  FolderGit2,
  GitPullRequest,
  LayoutDashboard,
  LogOut,
  Moon,
  Search,
  Settings,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_GROUPS = [
  {
    heading: 'Main',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/repositories', label: 'Explore Repositories', icon: FolderGit2 },
      { to: '/issues', label: 'Find Issues', icon: Search },
      { to: '/ai-assistant', label: 'AI Assistant', icon: Code2 },
    ],
  },
  {
    heading: 'Workspace',
    items: [
      { to: '/contributions', label: 'My Contributions', icon: GitPullRequest },
      { to: '/learning', label: 'Learning Roadmap', icon: BookOpen },
      { to: '/saved', label: 'Saved Repositories', icon: Bookmark },
      { to: '/research-evaluation', label: 'Research Evaluation', icon: FlaskConical },
      { to: '/testing-lab', label: 'Testing Lab', icon: Code2 },
    ],
  },
  {
    heading: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: UserCheck },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onCloseMobile();
    navigate('/login');
    toast.success('Signed out and GitHub OAuth grant revoked');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full lg:rounded-[28px] bg-white/75 dark:bg-[#17152D]/90 backdrop-blur-2xl text-[#09090B] dark:text-slate-100 border border-white/95 dark:border-purple-500/25 shadow-[0_24px_60px_-20px_rgba(109,40,217,0.18)] select-none">
      {/* Brand Header */}
      <div className="h-18 px-4 flex items-center justify-between">
        <NavLink to="/" onClick={onCloseMobile} className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#8B5CF6] to-[#22D3EE] shadow-md shadow-[#6D28D9]/25 flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <span className="block font-extrabold text-[15px] tracking-tight text-[#09090B] dark:text-white whitespace-nowrap">
                OpenSource
              </span>
              <span className="block font-bold text-xs tracking-tight text-[#09090B] dark:text-slate-200 whitespace-nowrap">
                Compass
              </span>
            </div>
          )}
        </NavLink>

        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-xl text-[#09090B] dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-xl text-[#09090B] dark:text-slate-300"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-2 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#09090B]/70 dark:text-slate-400 mb-1.5">
                {group.heading}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13px] transition-all duration-150 ${
                      isActive
                        ? 'sidebar-active-pill font-bold'
                        : 'font-semibold text-[#09090B] dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/10'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#09090B] dark:text-slate-300'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Theme Toggle Pill, User Profile & Logout (matching uploaded pic) */}
      <div className="p-3.5 space-y-2.5 border-t border-white/80 dark:border-white/10">
        {!collapsed && user && (
          <NavLink
            to="/profile"
            onClick={onCloseMobile}
            className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white/80 dark:bg-white/10 border border-white/90 dark:border-white/10 hover:bg-white transition"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={user.avatar || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                alt={user.displayName}
                className="w-8 h-8 rounded-full object-cover border border-[#8B5CF6]/40 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#09090B] dark:text-white truncate">
                  {user.displayName}
                </p>
                <p className="text-[11px] font-medium text-[#09090B]/75 dark:text-slate-300 truncate">
                  @{user.githubUsername}
                </p>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#09090B] dark:text-slate-300 shrink-0" />
          </NavLink>
        )}
        {!collapsed && (
          <div className="flex items-center justify-between px-2 py-1.5 rounded-full bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/10">
            <button
              onClick={() => theme !== 'light' && toggleTheme()}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-[#6D28D9] shadow-xs'
                  : 'text-slate-400'
              }`}
              aria-label="Light mode"
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
            <button
              onClick={() => theme !== 'dark' && toggleTheme()}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#6D28D9] text-white shadow-xs'
                  : 'text-[#64748B]'
              }`}
              aria-label="Dark mode"
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
          </div>
        )}

        {user && (
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-2xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-300 ${
          collapsed ? 'w-24' : 'w-68'
        }`}
      >
        <div className="sticky top-0 h-screen lg:p-3">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#17152D]/60 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-10 w-68 max-w-[82vw] h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
