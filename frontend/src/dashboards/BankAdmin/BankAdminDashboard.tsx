import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ShieldAlert,
  CheckCircle2,
  Send,
  BookOpen,
  Award,
  PlusCircle,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSkeleton, Modal, PageHeader, ProgressBar, StatCard } from '../../components/ui';

export const BankAdminDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignCourseId, setAssignCourseId] = useState('');
  const [assignBranchId, setAssignBranchId] = useState('');
  const [assignDays, setAssignDays] = useState(30);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/analytics/dashboard'), api.get('/courses'), api.get('/branches')])
      .then(([dashRes, courseRes, branchRes]) => {
        setData(dashRes.data);
        setCourses(courseRes.data.courses || []);
        setBranches(branchRes.data.branches || []);
        if (courseRes.data.courses?.[0]?.id) setAssignCourseId(courseRes.data.courses[0].id);
      })
      .catch((err) => showToast('error', 'Failed to load compliance hub', getApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleBulkAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: res } = await api.post('/enrollments/assign', {
        courseId: assignCourseId,
        branchId: assignBranchId || undefined,
        isMandatory: true,
        dueDays: Number(assignDays),
      });
      showToast('success', 'Mandatory Course Assigned', `Enrolled ${res.assignedCount} employee(s) and sent alerts.`);
      setAssignOpen(false);
      load();
    } catch (err) {
      showToast('error', 'Assignment Failed', getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemindOverdue = async () => {
    try {
      const { data: res } = await api.post('/notifications/send', {
        title: 'Action Required: Overdue Mandatory Compliance Training',
        message: 'You have overdue mandatory banking compliance course(s). Please complete them as soon as possible.',
        type: 'COMPLIANCE_ALERT',
        overdueOnly: true,
      });
      showToast('success', 'Reminders Sent', `Notified ${res.sentCount} employee(s) with overdue training.`);
    } catch (err) {
      showToast('error', 'Could not send reminders', getApiError(err));
    }
  };

  if (loading || !data) return <LoadingSkeleton />;
  const { summary, categoryMetrics, branchMetrics, overdueEnrollments } = data;
  const kycMetric = categoryMetrics.find((c: any) => c.category === 'KYC_AWARENESS');
  const amlMetric = categoryMetrics.find((c: any) => c.category === 'AML_AWARENESS');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bank Admin Compliance Hub"
        subtitle="Manage workforce onboarding, mandatory KYC & AML awareness, branch compliance, and learner reminders."
        badge={<Badge variant="teal">Bank Admin</Badge>}
        actions={
          <>
            <button onClick={handleRemindOverdue} className="btn-secondary">
              <Send className="h-4 w-4" /> Remind Overdue Staff
            </button>
            <button onClick={() => setAssignOpen(true)} className="btn-teal">
              <PlusCircle className="h-4 w-4" /> Assign Mandatory Course
            </button>
          </>
        }
      />

      {/* KYC & AML Dedicated Compliance Highlight Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <Badge variant="teal">KYC Mandatory Monitor</Badge>
            <span className="text-2xl font-extrabold text-teal-800">{kycMetric?.completionRate ?? 0}%</span>
          </div>
          <h3 className="mt-2 text-base font-bold text-navy-900">KYC Awareness &amp; CDD Completion</h3>
          <p className="text-xs text-slate-600 mb-3">
            {kycMetric?.completed ?? 0} of {kycMetric?.total ?? 0} employees certified · {kycMetric?.overdue ?? 0} overdue
          </p>
          <ProgressBar value={kycMetric?.completionRate ?? 0} color="bg-teal-600" showLabel={false} />
        </div>

        <div className="rounded-2xl border border-navy-200 bg-gradient-to-br from-navy-50 to-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <Badge variant="navy">AML Mandatory Monitor</Badge>
            <span className="text-2xl font-extrabold text-navy-900">{amlMetric?.completionRate ?? 0}%</span>
          </div>
          <h3 className="mt-2 text-base font-bold text-navy-900">AML Awareness &amp; Red Flags Completion</h3>
          <p className="text-xs text-slate-600 mb-3">
            {amlMetric?.completed ?? 0} of {amlMetric?.total ?? 0} employees certified · {amlMetric?.overdue ?? 0} overdue
          </p>
          <ProgressBar value={amlMetric?.completionRate ?? 0} color="bg-navy-800" showLabel={false} />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Workforce" value={summary.activeEmployees} subtitle="Across all branches" icon={Users} accent="navy" />
        <StatCard label="Compliance Rate" value={`${summary.complianceRate}%`} subtitle={`${summary.completedEnrollments}/${summary.totalEnrollments} completed`} icon={CheckCircle2} accent="teal" />
        <StatCard label="Overdue Mandatory" value={summary.overdueEnrollments} subtitle="Require immediate follow-up" icon={ShieldAlert} accent="red" />
        <StatCard label="Certificates Issued" value={summary.certificatesIssued} subtitle="Verified completions" icon={Award} accent="emerald" />
      </div>

      {/* Category Completion Chart & Branch Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="card p-5 lg:col-span-3">
          <h3 className="text-base font-bold text-navy-900">Training Completion by Banking Module</h3>
          <p className="text-xs text-slate-500 mb-4">Completion rate across all 8 required curriculum categories</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryMetrics} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="completionRate" name="Completion %" fill="#0d9488" radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-navy-900">Branch Compliance Ranking</h3>
            <Link to="/reports" className="text-xs font-semibold text-teal-700 hover:underline">Export CSV</Link>
          </div>
          <div className="space-y-4">
            {branchMetrics
              .slice()
              .sort((a: any, b: any) => b.complianceRate - a.complianceRate)
              .map((b: any) => (
                <div key={b.branchId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div>
                      <span className="font-semibold text-navy-900">{b.branchName}</span>
                      <span className="ml-2 text-xs text-slate-400">{b.city}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-700">{b.overdue} overdue</span>
                  </div>
                  <ProgressBar value={b.complianceRate} color={b.complianceRate >= 70 ? 'bg-teal-600' : 'bg-amber-500'} />
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Overdue Action Queue */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-navy-900">Overdue Mandatory Training Queue</h3>
            <p className="text-xs text-slate-500">Employees needing compliance reminders</p>
          </div>
          <Link to="/users" className="btn-secondary text-xs py-1.5"><BookOpen className="h-3.5 w-3.5" /> Manage Staff</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Branch</th>
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overdueEnrollments.length === 0 ? (
                <tr><td colSpan={4} className="px-5 py-8 text-center text-slate-500">No overdue mandatory enrollments right now.</td></tr>
              ) : (
                overdueEnrollments.map((o: any) => (
                  <tr key={o.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-medium text-navy-900">{o.employeeName} <span className="text-xs text-slate-400">({o.employeeCode})</span></td>
                    <td className="px-5 py-3 text-slate-600">{o.branchName}</td>
                    <td className="px-5 py-3 text-slate-700">{o.courseCode} — {o.courseTitle}</td>
                    <td className="px-5 py-3 w-40"><ProgressBar value={o.progressPercent} color="bg-red-500" /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk Assign Modal */}
      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign Mandatory Course" subtitle="Enroll active employees and automatically notify them">
        <form onSubmit={handleBulkAssign} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Course</label>
            <select value={assignCourseId} onChange={(e) => setAssignCourseId(e.target.value)} className="input-field" required>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Branch (optional)</label>
            <select value={assignBranchId} onChange={(e) => setAssignBranchId(e.target.value)} className="input-field">
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Due Within (Days)</label>
            <input type="number" min={1} max={180} value={assignDays} onChange={(e) => setAssignDays(Number(e.target.value))} className="input-field" required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAssignOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-teal">{submitting ? 'Assigning...' : 'Assign & Notify'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
