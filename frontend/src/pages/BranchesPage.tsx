import React, { useEffect, useState } from 'react';
import { Building2, Layers, Plus, MapPin } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton, Modal, PageHeader } from '../components/ui';

export const BranchesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branchModal, setBranchModal] = useState(false);
  const [deptModal, setDeptModal] = useState(false);

  const [bForm, setBForm] = useState({ code: '', name: '', city: '', region: 'South', address: '', phone: '' });
  const [dForm, setDForm] = useState({ code: '', name: '', description: '', branchId: '' });

  const canManage = user && ['SUPER_ADMIN', 'BANK_ADMIN'].includes(user.role);

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/branches'), api.get('/branches/departments')])
      .then(([bRes, dRes]) => {
        setBranches(bRes.data.branches || []);
        setDepartments(dRes.data.departments || []);
      })
      .catch((err) => showToast('error', 'Failed to load organization structure', getApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/branches', bForm);
      showToast('success', 'Branch Created', bForm.name);
      setBranchModal(false);
      setBForm({ code: '', name: '', city: '', region: 'South', address: '', phone: '' });
      load();
    } catch (err) {
      showToast('error', 'Failed to add branch', getApiError(err));
    }
  };

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/branches/departments', dForm);
      showToast('success', 'Department Created', dForm.name);
      setDeptModal(false);
      setDForm({ code: '', name: '', description: '', branchId: '' });
      load();
    } catch (err) {
      showToast('error', 'Failed to add department', getApiError(err));
    }
  };

  if (loading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branches & Departments"
        subtitle="Manage organizational units used for role-based access control, branch isolation, and compliance reporting."
        actions={
          canManage && (
            <>
              <button onClick={() => setDeptModal(true)} className="btn-secondary"><Plus className="h-4 w-4" /> Add Department</button>
              <button onClick={() => setBranchModal(true)} className="btn-teal"><Plus className="h-4 w-4" /> Add Branch</button>
            </>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {branches.map((b) => (
          <div key={b.id} className="card p-5 space-y-3 hover:shadow-elevated transition">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
                <Building2 className="h-5 w-5" />
              </div>
              <Badge variant="teal">{b.code}</Badge>
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-900">{b.name}</h3>
              <p className="text-xs text-slate-500 flex items-center gap-1 mt-1"><MapPin className="h-3 w-3" /> {b.city}, {b.region}</p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-600">
              <span>{b._count?.users ?? 0} staff</span>
              <span>{b._count?.departments ?? 0} dept(s)</span>
            </div>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 flex items-center gap-2">
          <Layers className="h-4 w-4 text-teal-600" />
          <h3 className="text-base font-bold text-navy-900">Departments</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Primary Branch</th>
                <th className="px-5 py-3">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departments.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3"><Badge variant="navy">{d.code}</Badge></td>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-navy-900">{d.name}</p>
                    <p className="text-xs text-slate-500">{d.description || '—'}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{d.branch?.name || 'Enterprise-wide'}</td>
                  <td className="px-5 py-3 font-semibold text-teal-700">{d._count?.users ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={branchModal} onClose={() => setBranchModal(false)} title="Add Bank Branch">
        <form onSubmit={handleAddBranch} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Code (e.g. CHN-005)" value={bForm.code} onChange={(e) => setBForm({ ...bForm, code: e.target.value })} className="input-field" required />
            <input placeholder="Region" value={bForm.region} onChange={(e) => setBForm({ ...bForm, region: e.target.value })} className="input-field" required />
          </div>
          <input placeholder="Branch Name" value={bForm.name} onChange={(e) => setBForm({ ...bForm, name: e.target.value })} className="input-field" required />
          <input placeholder="City" value={bForm.city} onChange={(e) => setBForm({ ...bForm, city: e.target.value })} className="input-field" required />
          <input placeholder="Address" value={bForm.address} onChange={(e) => setBForm({ ...bForm, address: e.target.value })} className="input-field" required />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBranchModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-teal">Create Branch</button>
          </div>
        </form>
      </Modal>

      <Modal open={deptModal} onClose={() => setDeptModal(false)} title="Add Department">
        <form onSubmit={handleAddDept} className="space-y-3">
          <input placeholder="Code (e.g. DEPT-AUDIT)" value={dForm.code} onChange={(e) => setDForm({ ...dForm, code: e.target.value })} className="input-field" required />
          <input placeholder="Department Name" value={dForm.name} onChange={(e) => setDForm({ ...dForm, name: e.target.value })} className="input-field" required />
          <input placeholder="Description" value={dForm.description} onChange={(e) => setDForm({ ...dForm, description: e.target.value })} className="input-field" />
          <select value={dForm.branchId} onChange={(e) => setDForm({ ...dForm, branchId: e.target.value })} className="input-field">
            <option value="">Enterprise-wide</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDeptModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-teal">Create Department</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
