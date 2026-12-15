import { useMemo, useState } from 'react';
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
  Search,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';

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
  const navigate = useNavigate();
  const [toolFilter, setToolFilter] = useState('');

  const handleLogout = async () => {
    await logout();
    onCloseMobile();
    navigate('/login');
    toast.success('Signed out');
  };

  const filteredGroups = useMemo(() => {
    const q = toolFilter.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => item.label.toLowerCase().includes(q)),
    })).filter((g) => g.items.length > 0);
  }, [toolFilter]);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111111] border-r border-[#292929] text-[#F5F5F5] select-none">
      {/* Header */}
      <div className="h-12 px-3.5 border-b border-[#292929] flex items-center justify-between gap-2">
        <NavLink to="/" onClick={onCloseMobile} className="flex items-center gap-2 overflow-hidden">
          <div className="w-6 h-6 rounded bg-[#1B1B1B] border border-[#292929] flex items-center justify-center shrink-0">
            <Compass className="w-3.5 h-3.5 text-[#F5F5F5]" />
          </div>
          {!collapsed && (
            <span className="font-medium text-xs tracking-tight text-[#F5F5F5] truncate">
              OpenSource Compass
            </span>
          )}
        </NavLink>

        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1 rounded text-[#999999] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] transition-colors cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1 rounded text-[#999999] hover:text-[#F5F5F5]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search Tools */}
      {!collapsed && (
        <div className="p-3 border-b border-[#292929]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#666666] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={toolFilter}
              onChange={(e) => setToolFilter(e.target.value)}
              placeholder="Search tools..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#080808] border border-[#292929] text-xs text-[#F5F5F5] placeholder:text-[#666666] outline-none focus:border-[#525252]"
            />
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
        {filteredGroups.map((group) => (
          <div key={group.heading} className="space-y-0.5">
            {!collapsed && (
              <p className="px-2.5 text-[10px] font-medium uppercase tracking-wider text-[#666666] mb-1">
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
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                      isActive
                        ? 'bg-[#1C1C1C] text-[#F5F5F5] border border-[#323232] font-medium'
                        : 'text-[#999999] border border-transparent hover:bg-[#171717] hover:text-[#F5F5F5]'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Profile & Sign out */}
      <div className="p-2.5 border-t border-[#292929] space-y-1">
        {!collapsed && user && (
          <NavLink
            to="/profile"
            onClick={onCloseMobile}
            className="flex items-center justify-between gap-2 p-2 rounded-md hover:bg-[#171717] transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={user.avatar || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                alt={user.displayName}
                className="w-6 h-6 rounded object-cover border border-[#292929] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F5F5F5] truncate">
                  {user.displayName}
                </p>
                <p className="text-[11px] text-[#777777] truncate">
                  @{user.githubUsername}
                </p>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#666666] shrink-0" />
          </NavLink>
        )}

        {user && (
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs text-[#999999] hover:text-red-400 hover:bg-[#171717] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-14' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/75" onClick={onCloseMobile} />
          <div className="relative z-10 w-60 max-w-[82vw] h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
