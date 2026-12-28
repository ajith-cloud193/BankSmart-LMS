import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  Building2,
  Activity,
  ScrollText,
  Settings,
  Lock,
  BookOpen,
  ArrowUpRight,
  AlertTriangle,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSkeleton, PageHeader, StatCard } from '../../components/ui';
import { formatDate } from '../../types';

export const SuperAdminDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => showToast('error', 'Failed to load governance metrics', getApiError(err)))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading || !data) return <LoadingSkeleton />;
  const { summary, branchMetrics, statusDistribution, recentAuditLogs } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Governance Console"
        subtitle="Executive overview of BankSmart LMS security, branches, compliance posture, and system audit activity."
        badge={<Badge variant="amber"><Lock className="h-3 w-3" /> Super Admin</Badge>}
        actions={
          <>
            <Link to="/roles" className="btn-secondary"><ShieldCheck className="h-4 w-4" /> Roles &amp; RBAC</Link>
            <Link to="/settings" className="btn-primary"><Settings className="h-4 w-4" /> Platform Settings</Link>
          </>
        }
      />

      {/* Governance Security Posture Strip */}
      <div className="rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 p-5 text-white shadow-elevated">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 divide-y md:divide-y-0 md:divide-x divide-white/10">
          <div className="pr-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">System Status</p>
            <p className="mt-1 flex items-center gap-2 text-lg font-bold"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" /> Operational</p>
            <p className="text-xs text-slate-300">JWT sessions &amp; RBAC active</p>
          </div>
          <div className="pt-3 md:pt-0 md:px-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">Audit Logging</p>
            <p className="mt-1 text-lg font-bold">Enforced</p>
            <p className="text-xs text-slate-300">{recentAuditLogs.length} recent events shown</p>
          </div>
          <div className="pt-3 md:pt-0 md:px-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">AI Governance</p>
            <p className="mt-1 text-lg font-bold">Human Approval</p>
            <p className="text-xs text-slate-300">{summary.draftQuestionsPending} draft MCQs queued</p>
          </div>
          <div className="pt-3 md:pt-0 md:pl-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">Overall Compliance</p>
            <p className="mt-1 text-lg font-bold">{summary.complianceRate}%</p>
            <p className="text-xs text-slate-300">{summary.overdueEnrollments} overdue enrollments</p>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Platform Users" value={summary.totalUsers} subtitle={`${summary.activeEmployees} active employees`} icon={Users} accent="navy" />
        <StatCard label="Active Branches" value={summary.totalBranches} subtitle="Multi-region coverage" icon={Building2} accent="teal" />
        <StatCard label="Published Courses" value={summary.publishedCourses} subtitle={`${summary.totalCourses} total catalog items`} icon={BookOpen} accent="blue" />
        <StatCard label="Assessment Pass Rate" value={`${summary.assessmentPassRate}%`} subtitle={`Avg score: ${summary.avgAssessmentScore}%`} icon={Activity} accent="emerald" />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-navy-900">Branch Compliance Comparison</h3>
              <p className="text-xs text-slate-500">Completion percentage across all bank branches</p>
            </div>
            <Link to="/reports" className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1">
              Full Report <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchMetrics} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="branchCode" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} unit="%" />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#cbd5e1', fontSize: 12 }} />
                <Bar dataKey="complianceRate" name="Compliance %" fill="#1a315d" radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-base font-bold text-navy-900">Enrollment Status Mix</h3>
          <p className="text-xs text-slate-500 mb-3">Platform-wide training lifecycle</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusDistribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={3}>
                  {statusDistribution.map((entry: any) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {statusDistribution.map((item: any) => (
              <div key={item.name} className="flex items-center justify-between text-xs bg-slate-50 px-2.5 py-1.5 rounded-lg">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-bold text-navy-900">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Stream & Quick Admin Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-teal-600" />
              Recent System Audit Trail
            </h3>
            <Link to="/audit-logs" className="text-xs font-semibold text-teal-700 hover:underline">View All</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentAuditLogs.map((log: any) => (
              <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="navy">{log.action}</Badge>
                    <span className="text-xs text-slate-500">{log.actor?.fullName || 'System'}</span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1">{log.summary}</p>
                </div>
                <span className="text-xs text-slate-400 shrink-0">{formatDate(log.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 space-y-3">
          <h3 className="text-base font-bold text-navy-900">Administrative Controls</h3>
          {[
            { to: '/users', title: 'Manage Admins & Staff', desc: 'Add, update roles, or deactivate accounts', icon: Users },
            { to: '/branches', title: 'Branches & Departments', desc: 'Configure bank organizational structure', icon: Building2 },
            { to: '/roles', title: 'RBAC Permission Matrix', desc: 'Review & update role access rules', icon: ShieldCheck },
            { to: '/audit-logs', title: 'Security Audit Logs', desc: 'Inspect authentication & compliance logs', icon: AlertTriangle },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 hover:border-teal-400 hover:bg-teal-50/30 transition"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-navy-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};
