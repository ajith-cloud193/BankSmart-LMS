import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  ShieldCheck,
  BookOpen,
  FileBarChart2,
  Award,
  Bell,
  Sparkles,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  X,
  Landmark,
  ClipboardCheck,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { getInitials, RoleName } from '../../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

const ROLE_META: Record<RoleName, { label: string; sidebarAccent: string; tagClass: string }> = {
  SUPER_ADMIN: { label: 'Super Admin Console', sidebarAccent: 'border-l-amber-400', tagClass: 'bg-amber-400/20 text-amber-200 border-amber-300/30' },
  BANK_ADMIN: { label: 'Bank Admin Portal', sidebarAccent: 'border-l-teal-400', tagClass: 'bg-teal-400/20 text-teal-200 border-teal-300/30' },
  TRAINER: { label: 'Trainer Studio', sidebarAccent: 'border-l-cyan-400', tagClass: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/30' },
  BRANCH_MANAGER: { label: 'Branch Command', sidebarAccent: 'border-l-emerald-400', tagClass: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/30' },
  EMPLOYEE: { label: 'Learning Portal', sidebarAccent: 'border-l-blue-400', tagClass: 'bg-blue-400/20 text-blue-200 border-blue-300/30' },
};

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    api
      .get('/notifications')
      .then((res) => {
        if (active) setUnreadCount(res.data.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (!user) return null;

  const meta = ROLE_META[user.role];

  const getNavItems = (): NavItem[] => {
    switch (user.role) {
      case 'SUPER_ADMIN':
        return [
          { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
          { label: 'Users & Admins', to: '/users', icon: Users },
          { label: 'Branches & Depts', to: '/branches', icon: Building2 },
          { label: 'Roles & Permissions', to: '/roles', icon: ShieldCheck },
          { label: 'Course Catalog', to: '/courses', icon: BookOpen },
          { label: 'Reports & Analytics', to: '/reports', icon: FileBarChart2 },
          { label: 'Audit Logs', to: '/audit-logs', icon: ScrollText },
          { label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
          { label: 'AI Center', to: '/ai-assistant', icon: Sparkles },
          { label: 'Platform Settings', to: '/settings', icon: Settings },
        ];
      case 'BANK_ADMIN':
        return [
          { label: 'Compliance Hub', to: '/dashboard', icon: LayoutDashboard },
          { label: 'Employees & Staff', to: '/users', icon: Users },
          { label: 'Branches & Depts', to: '/branches', icon: Building2 },
          { label: 'Courses & Assign', to: '/courses', icon: BookOpen },
          { label: 'Compliance Reports', to: '/reports', icon: FileBarChart2 },
          { label: 'Certificates', to: '/certificates', icon: Award },
          { label: 'Reminders', to: '/notifications', icon: Bell, badge: unreadCount },
          { label: 'Audit Logs', to: '/audit-logs', icon: ScrollText },
          { label: 'AI Assistant', to: '/ai-assistant', icon: Sparkles },
        ];
      case 'TRAINER':
        return [
          { label: 'Trainer Studio', to: '/dashboard', icon: LayoutDashboard },
          { label: 'My Courses', to: '/courses', icon: BookOpen },
          { label: 'Learners', to: '/users', icon: Users },
          { label: 'Analytics', to: '/reports', icon: FileBarChart2 },
          { label: 'Certificates', to: '/certificates', icon: Award },
          { label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
          { label: 'AI Quiz & Assistant', to: '/ai-assistant', icon: Sparkles },
        ];
      case 'BRANCH_MANAGER':
        return [
          { label: 'Branch Overview', to: '/dashboard', icon: LayoutDashboard },
          { label: 'Branch Employees', to: '/users', icon: Users },
          { label: 'Courses', to: '/courses', icon: BookOpen },
          { label: 'Branch Reports', to: '/reports', icon: FileBarChart2 },
          { label: 'Certificates', to: '/certificates', icon: Award },
          { label: 'Reminders', to: '/notifications', icon: Bell, badge: unreadCount },
          { label: 'AI Assistant', to: '/ai-assistant', icon: Sparkles },
        ];
      default:
        return [
          { label: 'My Dashboard', to: '/dashboard', icon: LayoutDashboard },
          { label: 'Assigned Courses', to: '/courses', icon: BookOpen },
          { label: 'My Certificates', to: '/certificates', icon: Award },
          { label: 'AI Learning Assistant', to: '/ai-assistant', icon: Sparkles },
          { label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
          { label: 'Progress Report', to: '/reports', icon: ClipboardCheck },
        ];
    }
  };

  const navItems = getNavItems();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-teal-600 text-white shadow-lg">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white leading-tight">BankSmart LMS</p>
            <p className="text-[11px] font-medium text-teal-300/90 leading-tight">Banking &amp; Compliance</p>
          </div>
        </div>
        <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role Portal Pill */}
      <div className="px-5 pt-4 pb-2">
        <div className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold tracking-wide uppercase ${meta.tagClass}`}>
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {meta.label}
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group flex items-center justify-between rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? `bg-white/10 text-white ${meta.sidebarAccent}`
                    : 'border-l-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0 opacity-90" />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 ? (
                <span className="rounded-full bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              ) : (
                <ChevronRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-40 transition" />
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow"
            style={{ backgroundColor: user.avatarColor || '#0d9488' }}
          >
            {getInitials(user.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-slate-400">{user.branchName || user.jobTitle}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-red-500/20 hover:text-red-200 hover:border-red-400/30"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4f7fb]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 flex-col no-print">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[85vw] flex flex-col shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-navy-800">{user.roleDisplayName}</span>
              <span>•</span>
              <span>{user.branchName ? `${user.branchName} (${user.branchCode})` : 'Enterprise Headquarters'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-semibold text-amber-800">
              Synthetic Demo Environment
            </span>
            <button
              onClick={() => navigate('/ai-assistant')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Assistant
            </button>
            <button
              onClick={() => navigate('/notifications')}
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 transition"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl animate-fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
};
