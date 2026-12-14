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
    heading: 'Learning & Contribution',
    items: [
      { to: '/learning', label: 'Learning Roadmap', icon: BookOpen },
      { to: '/contributions', label: 'My Contributions', icon: GitPullRequest },
      { to: '/saved', label: 'Saved Repositories', icon: Bookmark },
    ],
  },
  {
    heading: 'Developer Tools',
    items: [
      { to: '/repository-intelligence', label: 'Repository Intelligence', icon: FlaskConical },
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
    <div className="flex flex-col h-full lg:rounded-[28px] bg-[#18100B]/82 backdrop-blur-2xl text-[#F4EFE8] border border-[#F4EFE8]/14 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] select-none">
      {/* Brand Header */}
      <div className="h-18 px-4 flex items-center justify-between">
        <NavLink to="/" onClick={onCloseMobile} className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#F07D24] to-[#FFB347] shadow-md shadow-[#F07D24]/30 flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5 text-[#120C08]" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <span className="block font-display font-bold text-sm tracking-tight text-[#F4EFE8] whitespace-nowrap">
                OpenSource
              </span>
              <span className="block font-bold text-[11px] tracking-widest uppercase text-[#FFB347] whitespace-nowrap">
                Compass
              </span>
            </div>
          )}
        </NavLink>

        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-xl text-[#C7B9AC] hover:bg-[#F4EFE8]/10 hover:text-[#F4EFE8] transition"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-xl text-[#C7B9AC]"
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
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#D9BC85]/70 mb-1.5">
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
                        : 'font-semibold text-[#C7B9AC] hover:bg-[#F4EFE8]/10 hover:text-[#F4EFE8]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#120C08]' : 'text-[#D9BC85]'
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

      {/* Bottom Theme Toggle Pill, User Profile & Logout */}
      <div className="p-3.5 space-y-2.5 border-t border-[#F4EFE8]/10">
        {!collapsed && user && (
          <NavLink
            to="/profile"
            onClick={onCloseMobile}
            className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#F4EFE8]/5 border border-[#F4EFE8]/12 hover:border-[#FFB347]/40 transition"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={user.avatar || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                alt={user.displayName}
                className="w-8 h-8 rounded-full object-cover border border-[#FFB347]/50 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#F4EFE8] truncate">
                  {user.displayName}
                </p>
                <p className="text-[11px] font-medium text-[#D9BC85] truncate">
                  @{user.githubUsername}
                </p>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#C7B9AC] shrink-0" />
          </NavLink>
        )}
        {!collapsed && (
          <div className="flex items-center justify-between px-2 py-1.5 rounded-full bg-[#120C08]/70 border border-[#F4EFE8]/12">
            <button
              onClick={() => theme !== 'light' && toggleTheme()}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                theme === 'light'
                  ? 'bg-[#D9BC85] text-[#120C08] shadow-xs'
                  : 'text-[#B8ABA0]'
              }`}
              aria-label="Warm tone"
            >
              <Sun className="w-3.5 h-3.5" /> Warm
            </button>
            <button
              onClick={() => theme !== 'dark' && toggleTheme()}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                theme === 'dark'
                  ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] shadow-xs'
                  : 'text-[#B8ABA0]'
              }`}
              aria-label="Obsidian dark mode"
            >
              <Moon className="w-3.5 h-3.5" /> Obsidian
            </button>
          </div>
        )}

        {user && (
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-2xl text-xs font-semibold text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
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
