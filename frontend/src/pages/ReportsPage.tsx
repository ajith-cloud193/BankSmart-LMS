import React, { useEffect, useState } from 'react';
import { Download, FileBarChart2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSkeleton, PageHeader, ProgressBar, StatusBadge } from '../components/ui';
import { formatCategory, formatDate } from '../types';

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const isEmployee = user?.role === 'EMPLOYEE';

  useEffect(() => {
    Promise.all([
      api.get('/analytics/dashboard'),
      isEmployee ? api.get('/enrollments/my') : api.get('/enrollments'),
    ])
      .then(([dRes, eRes]) => {
        setData(dRes.data);
        setEnrollments(eRes.data.enrollments || []);
      })
      .catch((err) => showToast('error', 'Failed to load reports', getApiError(err)))
      .finally(() => setLoading(false));
  }, [isEmployee, showToast]);

  const downloadCsv = async () => {
    try {
      const res = await api.get('/analytics/export/compliance', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'banksmart-compliance-report.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('success', 'CSV Report Exported');
    } catch (err) {
      showToast('error', 'Export Failed', getApiError(err));
    }
  };

  if (loading || !data) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEmployee ? 'My Learning Progress Report' : 'Compliance Reports & Analytics'}
        subtitle={
          isEmployee
            ? 'Detailed summary of your assigned courses, completion status, and due dates.'
            : 'Branch-wise and module-wise compliance analytics with downloadable CSV reporting.'
        }
        actions={
          !isEmployee && (
            <button onClick={downloadCsv} className="btn-teal">
              <Download className="h-4 w-4" /> Export Compliance CSV
            </button>
          )
        }
      />

      {!isEmployee && data.categoryMetrics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="card p-5">
            <h3 className="text-base font-bold text-navy-900 mb-3">Module Completion Rates</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.categoryMetrics} margin={{ left: -12, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={0} angle={-18} textAnchor="end" height={58} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                  <Bar dataKey="completionRate" name="Completion %" fill="#0d9488" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="text-base font-bold text-navy-900 mb-3">Branch Performance</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.branchMetrics} margin={{ left: -12, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="branchCode" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                  <Bar dataKey="complianceRate" name="Compliance %" fill="#1a315d" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 flex items-center gap-2">
          <FileBarChart2 className="h-4 w-4 text-teal-600" />
          <h3 className="text-base font-bold text-navy-900">Enrollment Compliance Records ({enrollments.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {!isEmployee && <th className="px-5 py-3">Employee</th>}
                {!isEmployee && <th className="px-5 py-3">Branch</th>}
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Due Date</th>
                <th className="px-5 py-3">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrollments.slice(0, 60).map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  {!isEmployee && <td className="px-5 py-3 font-medium text-navy-900">{e.user?.fullName}</td>}
                  {!isEmployee && <td className="px-5 py-3 text-xs text-slate-600">{e.user?.branch?.name || 'HQ'}</td>}
                  <td className="px-5 py-3 font-medium text-slate-800">{e.course.code} — {e.course.title}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">{formatCategory(e.course.category)}</td>
                  <td className="px-5 py-3"><StatusBadge status={e.status} /></td>
                  <td className="px-5 py-3 text-xs text-slate-500">{formatDate(e.dueDate)}</td>
                  <td className="px-5 py-3 w-36"><ProgressBar value={e.progressPercent} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
