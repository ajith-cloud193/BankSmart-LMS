import React, { useEffect, useState } from 'react';
import { Search, Plus, UserCheck, UserX, Edit2, Eye, X } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton, Modal, PageHeader } from '../components/ui';
import { formatDate, getInitials, RoleName } from '../types';

export const UsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    employeeCode: '',
    email: '',
    password: 'Password@123',
    fullName: '',
    jobTitle: '',
    roleName: 'EMPLOYEE' as RoleName,
    branchId: '',
    departmentId: '',
  });

  const canManage =
    currentUser && ['SUPER_ADMIN', 'BANK_ADMIN'].includes(currentUser.role);

  const load = () => {
    setLoading(true);
    const params: any = {};

    if (search) params.search = search;
    if (roleFilter) params.role = roleFilter;

    Promise.all([
      api.get('/users', { params }),
      api.get('/branches'),
      api.get('/branches/departments'),
    ])
      .then(([uRes, bRes, dRes]) => {
        setUsers(uRes.data.users || []);
        setBranches(bRes.data.branches || []);
        setDepartments(dRes.data.departments || []);
      })
      .catch((err) =>
        showToast('error', 'Failed to load users', getApiError(err))
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [search, roleFilter]);

  const openDetails = (u: any) => {
  setSelectedUser(u);
  setDetailsOpen(true);
};

  const openCreate = () => {
    setEditing(null);
    setForm({
      employeeCode: `EMP-${Math.floor(2000 + Math.random() * 7000)}`,
      email: '',
      password: 'Password@123',
      fullName: '',
      jobTitle: '',
      roleName: 'EMPLOYEE',
      branchId: branches[0]?.id || '',
      departmentId: departments[0]?.id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (u: any) => {
    setEditing(u);
    setForm({
      employeeCode: u.employeeCode,
      email: u.email,
      password: '',
      fullName: u.fullName,
      jobTitle: u.jobTitle,
      roleName: u.role.name,
      branchId: u.branchId || '',
      departmentId: u.departmentId || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, {
          fullName: form.fullName,
          jobTitle: form.jobTitle,
          roleName: form.roleName,
          branchId: form.branchId || null,
          departmentId: form.departmentId || null,
        });

        showToast('success', 'User Updated', form.fullName);
      } else {
        await api.post('/users', form);

        showToast(
          'success',
          'User Created',
          `${form.fullName} added to BankSmart LMS.`
        );
      }

      setModalOpen(false);
      load();
    } catch (err) {
      showToast('error', 'Save Failed', getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: any) => {
    try {
      await api.put(`/users/${u.id}`, { isActive: !u.isActive });

      showToast(
        'success',
        u.isActive ? 'Account Deactivated' : 'Account Activated',
        u.fullName
      );

      load();
    } catch (err) {
      showToast('error', 'Update Failed', getApiError(err));
    }
  };

  const detailRow = (label: string, value: any) => (
    <div className="border-b border-slate-100 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-slate-800">
        {value || 'Not available'}
      </p>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          currentUser?.role === 'BRANCH_MANAGER'
            ? `Employees — ${currentUser.branchName}`
            : 'User & Employee Directory'
        }
        subtitle={
          currentUser?.role === 'BRANCH_MANAGER'
            ? 'Strictly scoped to staff assigned to your branch.'
            : 'Manage bank employees, trainers, branch managers, and administrators.'
        }
        actions={
          canManage && (
            <button onClick={openCreate} className="btn-teal">
              <Plus className="h-4 w-4" /> Add User
            </button>
          )
        }
      />

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, code, email, or title..."
            className="input-field pl-10"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input-field sm:w-52"
        >
          <option value="">All Roles</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="BANK_ADMIN">Bank Admin</option>
          <option value="TRAINER">Trainer</option>
          <option value="BRANCH_MANAGER">Branch Manager</option>
          <option value="EMPLOYEE">Employee</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : users.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">
          No users found.
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Branch / Dept</th>
                  <th className="px-5 py-3">Courses / Certs</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Last Login</th>
                  {canManage && (
                    <th className="px-5 py-3 text-right">Actions</th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                          style={{
                            backgroundColor: u.avatarColor || '#0d9488',
                          }}
                        >
                          {getInitials(u.fullName)}
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={() => openDetails(u)}
                            className="font-semibold text-navy-900 hover:text-teal-700 hover:underline text-left"
                          >
                            {u.fullName}
                          </button>

                          <p className="text-xs text-slate-500">
                            {u.employeeCode} · {u.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3">
                      <Badge variant="navy">{u.role.displayName}</Badge>
                    </td>

                    <td className="px-5 py-3 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">
                        {u.branch?.name || 'HQ'}
                      </p>
                      <p>{u.department?.name || '—'}</p>
                    </td>

                    <td className="px-5 py-3 text-xs text-slate-600">
                      {u._count?.enrollments ?? 0} enrolled ·{' '}
                      <span className="font-semibold text-teal-700">
                        {u._count?.certificates ?? 0} cert(s)
                      </span>
                    </td>

                    <td className="px-5 py-3">
                      <Badge variant={u.isActive ? 'green' : 'red'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>

                    <td className="px-5 py-3 text-xs text-slate-500">
                      {formatDate(u.lastLoginAt)}
                    </td>

                    {canManage && (
                      <td className="px-5 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => openEdit(u)}
                          className="btn-secondary text-xs py-1 px-2.5"
                          title="Edit user"
                        >
                          <Edit2 className="h-3 w-3" />
                        </button>

                        <button
                          onClick={() => toggleActive(u)}
                          className="btn-secondary text-xs py-1 px-2.5"
                          title={u.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {u.isActive ? (
                            <UserX className="h-3 w-3 text-red-600" />
                          ) : (
                            <UserCheck className="h-3 w-3 text-emerald-600" />
                          )}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Employee Details Modal */}
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Employee Details"
        subtitle="User profile and banking LMS account information"
        size="lg"
      >
        {selectedUser && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-4">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-xl text-lg font-bold text-white"
                style={{
                  backgroundColor: selectedUser.avatarColor || '#0d9488',
                }}
              >
                {getInitials(selectedUser.fullName)}
              </div>

              <div className="min-w-0">
                <h3 className="text-lg font-bold text-navy-900">
                  {selectedUser.fullName}
                </h3>
                <p className="text-sm text-slate-500">
                  {selectedUser.employeeCode}
                </p>
                <div className="mt-2">
                  <Badge variant={selectedUser.isActive ? 'green' : 'red'}>
                    {selectedUser.isActive ? 'Active Account' : 'Inactive Account'}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
              {detailRow('Work Email', selectedUser.email)}
              {detailRow('Job Title', selectedUser.jobTitle)}
              {detailRow('Role', selectedUser.role?.displayName)}
              {detailRow('Branch', selectedUser.branch?.name || 'HQ')}
              {detailRow('Department', selectedUser.department?.name)}
              {detailRow('Last Login', formatDate(selectedUser.lastLoginAt))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Enrolled Courses</p>
                <p className="mt-1 text-2xl font-bold text-navy-900">
                  {selectedUser._count?.enrollments ?? 0}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Certificates</p>
                <p className="mt-1 text-2xl font-bold text-teal-700">
                  {selectedUser._count?.certificates ?? 0}
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                className="btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit User' : 'Add Bank User'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Full Name
              </label>
              <input
                value={form.fullName}
                onChange={(e) =>
                  setForm({ ...form, fullName: e.target.value })
                }
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Employee Code
              </label>
              <input
                value={form.employeeCode}
                onChange={(e) =>
                  setForm({ ...form, employeeCode: e.target.value })
                }
                className="input-field"
                disabled={!!editing}
                required
              />
            </div>
          </div>

          {!editing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Work Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Initial Password
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  className="input-field"
                  required
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Job Title
              </label>
              <input
                value={form.jobTitle}
                onChange={(e) =>
                  setForm({ ...form, jobTitle: e.target.value })
                }
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Role
              </label>
              <select
                value={form.roleName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roleName: e.target.value as RoleName,
                  })
                }
                className="input-field"
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="BRANCH_MANAGER">Branch Manager</option>
                <option value="TRAINER">Trainer</option>
                <option value="BANK_ADMIN">Bank Admin</option>
                {currentUser?.role === 'SUPER_ADMIN' && (
                  <option value="SUPER_ADMIN">Super Admin</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Branch
              </label>
              <select
                value={form.branchId}
                onChange={(e) =>
                  setForm({ ...form, branchId: e.target.value })
                }
                className="input-field"
              >
                <option value="">Select Branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Department
              </label>
              <select
                value={form.departmentId}
                onChange={(e) =>
                  setForm({ ...form, departmentId: e.target.value })
                }
                className="input-field"
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="btn-teal"
            >
              {saving ? 'Saving...' : 'Save User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};