import React, { useEffect, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton, PageHeader } from '../components/ui';
import { formatDate } from '../types';

export const AuditLogsPage: React.FC = () => {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      api
        .get('/audit', { params: search ? { search } : {} })
        .then((res) => setLogs(res.data.logs || []))
        .catch((err) => showToast('error', 'Failed to load audit logs', getApiError(err)))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [search, showToast]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Audit Logs"
        subtitle="Immutable activity history for authentication, RBAC changes, course assignments, AI drafts, and certificate issuances."
        badge={<Badge variant="navy"><ScrollText className="h-3 w-3" /> Compliance Trail</Badge>}
      />

      <div className="card p-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search actions, entities, or event descriptions..." className="input-field pl-10" />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Entity</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Summary</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 whitespace-nowrap"><Badge variant={log.action.includes('FAIL') ? 'red' : 'teal'}>{log.action}</Badge></td>
                    <td className="px-5 py-3 text-xs font-medium text-slate-600">{log.entityType}</td>
                    <td className="px-5 py-3 text-xs text-slate-700">{log.actor?.fullName || 'System'}</td>
                    <td className="px-5 py-3 text-xs text-slate-700">{log.summary}</td>
                    <td className="px-5 py-3 text-xs text-slate-400 whitespace-nowrap">{formatDate(log.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
