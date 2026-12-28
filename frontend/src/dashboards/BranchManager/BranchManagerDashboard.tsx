import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Users, CheckCircle2, AlertCircle, Download, Send, Award } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSkeleton, PageHeader, ProgressBar, StatCard } from '../../components/ui';
import { formatDate } from '../../types';

export const BranchManagerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => showToast('error', 'Failed to load branch dashboard', getApiError(err)))
      .finally(() => setLoading(false));
  }, [showToast]);

  const handleSendReminder = async (userId?: string, name?: string) => {
    try {
      const { data: res } = await api.post('/notifications/send', {
        title: `Branch Training Reminder (${user?.branchCode})`,
        message: 'Please complete your pending or overdue mandatory compliance courses at the earliest.',
        type: 'REMINDER',
        ...(userId ? { userIds: [userId] } : { overdueOnly: true }),
      });
      showToast('success', 'Reminder Sent', userId ? `Notified ${name}.` : `Notified ${res.sentCount} overdue employee(s).`);
    } catch (err) {
      showToast('error', 'Reminder Failed', getApiError(err));
    }
  };

  const handleExportBranchCsv = async () => {
    try {
      const res = await api.get('/analytics/export/compliance', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `branch-${user?.branchCode || 'report'}-compliance.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('success', 'Branch Report Downloaded');
    } catch (err) {
      showToast('error', 'Export Failed', getApiError(err));
    }
  };

  if (loading || !data) return <LoadingSkeleton />;
  const { summary, statusDistribution, overdueEnrollments, categoryMetrics } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${user?.branchName || 'Assigned Branch'} Command`}
        subtitle={`Scoped strictly to branch ${user?.branchCode || ''} — monitor employee compliance, pending courses, and assessment performance.`}
        badge={<Badge variant="green"><Building2 className="h-3 w-3" /> Branch Isolated</Badge>}
        actions={
          <>
            <button onClick={handleExportBranchCsv} className="btn-secondary">
              <Download className="h-4 w-4" /> Branch Report CSV
            </button>
            <button onClick={() => handleSendReminder()} className="btn-teal">
              <Send className="h-4 w-4" /> Remind Overdue Staff
            </button>
          </>
        }
      />

      {/* Branch KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Branch Employees" value={summary.activeEmployees} subtitle={`Branch ${user?.branchCode}`} icon={Users} accent="navy" />
        <StatCard label="Branch Compliance" value={`${summary.complianceRate}%`} subtitle={`${summary.completedEnrollments} completed`} icon={CheckCircle2} accent="teal" />
        <StatCard label="Pending / Overdue" value={summary.overdueEnrollments} subtitle={`${summary.inProgressEnrollments} in progress`} icon={AlertCircle} accent="red" />
        <StatCard label="Avg Assessment Score" value={`${summary.avgAssessmentScore}%`} subtitle={`${summary.certificatesIssued} branch certificates`} icon={Award} accent="emerald" />
      </div>

      {/* Donut + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-5">
          <h3 className="text-base font-bold text-navy-900">Branch Training Status</h3>
          <p className="text-xs text-slate-500 mb-3">Your branch team only</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusDistribution} dataKey="value" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={3}>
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

        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-navy-900">Mandatory Module Completion (Branch Scope)</h3>
            <Link to="/users" className="text-xs font-semibold text-teal-700 hover:underline">View Branch Roster</Link>
          </div>
          <div className="space-y-3.5">
            {categoryMetrics.map((c: any) => (
              <div key={c.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-navy-900">{c.label}</span>
                  <span className="text-slate-500">{c.completed}/{c.total} completed</span>
                </div>
                <ProgressBar value={c.completionRate} color={c.completionRate >= 75 ? 'bg-teal-600' : c.completionRate >= 40 ? 'bg-blue-600' : 'bg-amber-500'} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pending / Overdue Employees inside Branch */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-navy-900">Overdue Mandatory Training — {user?.branchName}</h3>
          <p className="text-xs text-slate-500">Send targeted reminders directly to branch associates</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Due Date</th>
                <th className="px-5 py-3">Progress</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overdueEnrollments.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-slate-500">All branch employees are on track!</td></tr>
              ) : (
                overdueEnrollments.map((o: any) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-navy-900">{o.employeeName} <span className="text-xs text-slate-400">({o.employeeCode})</span></td>
                    <td className="px-5 py-3 text-slate-700">{o.courseCode} — {o.courseTitle}</td>
                    <td className="px-5 py-3 text-red-600 font-medium">{formatDate(o.dueDate)}</td>
                    <td className="px-5 py-3 w-36"><ProgressBar value={o.progressPercent} color="bg-red-500" /></td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => handleSendReminder(o.userId, o.employeeName)} className="btn-secondary text-xs py-1.5 px-3">
                        <Send className="h-3 w-3" /> Remind
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
