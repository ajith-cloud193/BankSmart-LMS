import React, { useEffect, useState } from 'react';
import { ShieldCheck, Save } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton, PageHeader } from '../components/ui';

export const RolesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const load = () => {
    setLoading(true);
    api
      .get('/roles')
      .then((res) => {
        setRoles(res.data.roles || []);
        setPermissions(res.data.permissions || []);
      })
      .catch((err) => showToast('error', 'Failed to load RBAC matrix', getApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const togglePerm = (roleId: string, code: string) => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id !== roleId || r.name === 'SUPER_ADMIN') return r;
        const has = r.permissionCodes.includes(code);
        return {
          ...r,
          permissionCodes: has ? r.permissionCodes.filter((c: string) => c !== code) : [...r.permissionCodes, code],
        };
      })
    );
  };

  const saveRole = async (role: any) => {
    setSavingId(role.id);
    try {
      await api.put(`/roles/${role.id}/permissions`, { permissionCodes: role.permissionCodes });
      showToast('success', 'Permissions Saved', `Updated ${role.displayName} RBAC policy.`);
    } catch (err) {
      showToast('error', 'Failed to save permissions', getApiError(err));
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions Matrix"
        subtitle="Configure Role-Based Access Control (RBAC) across BankSmart LMS modules. Super Admin retains full governance permissions."
        badge={<Badge variant="amber"><ShieldCheck className="h-3 w-3" /> Security Policy</Badge>}
      />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-navy-900 text-white text-left">
              <tr>
                <th className="px-4 py-3.5 min-w-[220px]">Permission</th>
                {roles.map((r) => (
                  <th key={r.id} className="px-3 py-3.5 text-center min-w-[125px]">
                    <p className="font-bold">{r.displayName}</p>
                    <p className="text-[10px] font-normal text-teal-300">{r.userCount} user(s)</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permissions.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy-900">{p.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{p.code}</p>
                  </td>
                  {roles.map((r) => {
                    const checked = r.permissionCodes.includes(p.code);
                    return (
                      <td key={r.id} className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!isSuperAdmin || r.name === 'SUPER_ADMIN'}
                          onChange={() => togglePerm(r.id, p.code)}
                          className="h-4 w-4 rounded text-teal-600 focus:ring-teal-500 disabled:opacity-60 cursor-pointer"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            {isSuperAdmin && (
              <tfoot className="bg-slate-50 border-t border-slate-200">
                <tr>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-500">Save Role Changes</td>
                  {roles.map((r) => (
                    <td key={r.id} className="px-3 py-3 text-center">
                      {r.name !== 'SUPER_ADMIN' ? (
                        <button onClick={() => saveRole(r)} disabled={savingId === r.id} className="btn-teal text-[11px] py-1.5 px-3">
                          <Save className="h-3 w-3" /> {savingId === r.id ? '...' : 'Save'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Locked</span>
                      )}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
