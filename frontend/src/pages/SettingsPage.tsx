import React, { useEffect, useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton, PageHeader } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => setSettings(res.data.settings || []))
      .catch((err) => showToast('error', 'Failed to load settings', getApiError(err)))
      .finally(() => setLoading(false));
  }, [showToast]);

  const updateValue = (key: string, value: string) => {
    setSettings((prev) => prev.map((s) => (s.key === key ? { ...s, value } : s)));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/settings', { settings: settings.map((s) => ({ key: s.key, value: s.value })) });
      showToast('success', 'Platform Settings Saved');
    } catch (err) {
      showToast('error', 'Save Failed', getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Platform Settings"
        subtitle="Global compliance defaults, certificate validity, security timeouts, and AI governance flags."
        badge={<Badge variant="amber"><Settings className="h-3 w-3" /> Super Admin</Badge>}
        actions={
          isSuperAdmin && (
            <button onClick={handleSave} disabled={saving} className="btn-teal">
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          )
        }
      />

      <div className="card divide-y divide-slate-100">
        {settings.map((s) => (
          <div key={s.key} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="max-w-lg">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-navy-900 font-mono">{s.key}</p>
                <Badge variant="slate">{s.category}</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">{s.description}</p>
            </div>
            <input
              value={s.value}
              disabled={!isSuperAdmin}
              onChange={(e) => updateValue(s.key, e.target.value)}
              className="input-field sm:w-72"
            />
          </div>
        ))}
      </div>
    </div>
  );
};
