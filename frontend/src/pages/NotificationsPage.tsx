import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Send, AlertTriangle, Award, Info } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, LoadingSkeleton, Modal, PageHeader } from '../components/ui';
import { formatDate } from '../types';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendModal, setSendModal] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', type: 'REMINDER', overdueOnly: true });
  const [sending, setSending] = useState(false);

  const canSend = user && ['SUPER_ADMIN', 'BANK_ADMIN', 'TRAINER', 'BRANCH_MANAGER'].includes(user.role);

  const load = () => {
    setLoading(true);
    api
      .get('/notifications')
      .then((res) => setNotifications(res.data.notifications || []))
      .catch((err) => showToast('error', 'Failed to load notifications', getApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      showToast('success', 'All notifications marked read');
      load();
    } catch (err) {
      showToast('error', 'Action failed', getApiError(err));
    }
  };

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {}
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const { data } = await api.post('/notifications/send', form);
      showToast('success', 'Notification Sent', `Delivered to ${data.sentCount} recipient(s).`);
      setSendModal(false);
      setForm({ title: '', message: '', type: 'REMINDER', overdueOnly: true });
    } catch (err) {
      showToast('error', 'Send Failed', getApiError(err));
    } finally {
      setSending(false);
    }
  };

  const iconFor = (type: string) => {
    if (type === 'COMPLIANCE_ALERT') return <AlertTriangle className="h-5 w-5 text-red-600" />;
    if (type === 'CERTIFICATE_ISSUED') return <Award className="h-5 w-5 text-teal-600" />;
    return <Info className="h-5 w-5 text-blue-600" />;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Reminders"
        subtitle="Stay up to date with compliance alerts, course assignments, and certificate issuances."
        actions={
          <>
            <button onClick={markAllRead} className="btn-secondary text-xs"><CheckCheck className="h-4 w-4" /> Mark All Read</button>
            {canSend && (
              <button onClick={() => setSendModal(true)} className="btn-teal text-xs"><Send className="h-4 w-4" /> Send Reminder</button>
            )}
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" description="You're all caught up on compliance alerts and updates." />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.isRead && markRead(n.id)}
              className={`card p-4 flex items-start gap-4 cursor-pointer transition hover:shadow-elevated ${
                !n.isRead ? 'border-l-4 border-l-teal-500 bg-teal-50/20' : ''
              }`}
            >
              <div className="mt-0.5 shrink-0">{iconFor(n.type)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-navy-900">{n.title}</h4>
                  {!n.isRead && <Badge variant="teal">Unread</Badge>}
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  {n.sender?.fullName ? `From ${n.sender.fullName} · ` : ''}
                  {formatDate(n.createdAt)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={sendModal} onClose={() => setSendModal(false)} title="Send Compliance Reminder" subtitle={user?.role === 'BRANCH_MANAGER' ? `Scoped to ${user.branchName}` : 'Deliver notification to selected employees'}>
        <form onSubmit={handleSend} className="space-y-4">
          <input placeholder="Reminder title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-field" required />
          <textarea rows={3} placeholder="Message body..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input-field" required />
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="input-field">
            <option value="REMINDER">Training Reminder</option>
            <option value="COMPLIANCE_ALERT">Compliance Alert</option>
            <option value="INFO">General Announcement</option>
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.overdueOnly} onChange={(e) => setForm({ ...form, overdueOnly: e.target.checked })} className="rounded text-teal-600" />
            Target employees with overdue mandatory courses only
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSendModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={sending} className="btn-teal">{sending ? 'Sending...' : 'Send Now'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
