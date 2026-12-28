import React from 'react';
import { LucideIcon, X } from 'lucide-react';

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'navy' | 'teal' | 'blue' | 'amber' | 'red' | 'emerald';
  trend?: string;
}> = ({ label, value, subtitle, icon: Icon, accent = 'navy', trend }) => {
  const accentMap = {
    navy: 'bg-navy-50 text-navy-800 border-navy-100',
    teal: 'bg-teal-50 text-teal-700 border-teal-100',
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    red: 'bg-red-50 text-red-700 border-red-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  };

  return (
    <div className="card p-5 transition hover:shadow-elevated hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-navy-900 tabular-nums">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${accentMap[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {trend && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          <span className="text-xs font-medium text-teal-700">{trend}</span>
        </div>
      )}
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'navy' | 'teal' | 'green' | 'amber' | 'red' | 'slate' | 'blue';
  className?: string;
}> = ({ children, variant = 'slate', className = '' }) => {
  const styles = {
    navy: 'bg-navy-100 text-navy-800 border-navy-200',
    teal: 'bg-teal-50 text-teal-700 border-teal-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[variant]} ${className}`}>
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  switch (status) {
    case 'COMPLETED':
    case 'APPROVED':
    case 'PUBLISHED':
      return <Badge variant="green">{status.replace(/_/g, ' ')}</Badge>;
    case 'IN_PROGRESS':
    case 'ASSIGNED':
      return <Badge variant="blue">{status.replace(/_/g, ' ')}</Badge>;
    case 'OVERDUE':
    case 'REJECTED':
      return <Badge variant="red">{status.replace(/_/g, ' ')}</Badge>;
    case 'DRAFT':
    case 'ARCHIVED':
      return <Badge variant="amber">{status.replace(/_/g, ' ')}</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
};

export const ProgressBar: React.FC<{ value: number; color?: string; showLabel?: boolean }> = ({
  value,
  color = 'bg-teal-600',
  showLabel = true,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2.5 w-full">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && <span className="text-xs font-semibold text-slate-600 w-9 text-right tabular-nums">{clamped}%</span>}
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'md', children }) => {
  if (!open) return null;
  const maxW = size === 'xl' ? 'max-w-3xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm animate-fade-in">
      <div className={`w-full ${maxW} max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 animate-slide-up`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-navy-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-4 animate-pulse">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-28 rounded-xl bg-slate-200/70" />
      ))}
    </div>
    <div className="card p-5 space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-10 rounded-lg bg-slate-200/60" />
      ))}
    </div>
  </div>
);

export const EmptyState: React.FC<{
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-400 shadow-sm">
      <Icon className="h-6 w-6" />
    </div>
    <h4 className="mt-4 text-sm font-semibold text-navy-900">{title}</h4>
    <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}> = ({ title, subtitle, actions, badge }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <div className="flex items-center gap-2.5 flex-wrap">
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">{title}</h1>
        {badge}
      </div>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
  </div>
);
