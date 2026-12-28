import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, Lock, Mail, ShieldCheck, Sparkles, BookOpenCheck, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiError } from '../services/api';
import { DemoAccount } from '../types';

const DEMO_FALLBACK_ACCOUNTS: DemoAccount[] = [
  { role: 'SUPER_ADMIN', label: 'Super Admin', name: 'Aarav Mehta', email: 'superadmin@banksmart.demo', scope: 'Platform-wide Governance' },
  { role: 'BANK_ADMIN', label: 'Bank Admin', name: 'Priya Nair', email: 'bankadmin@banksmart.demo', scope: 'Workforce & Compliance' },
  { role: 'TRAINER', label: 'Trainer', name: 'Rohan Kulkarni', email: 'trainer@banksmart.demo', scope: 'Courses & AI Quiz Studio' },
  { role: 'BRANCH_MANAGER', label: 'Branch Manager', name: 'Sneha Reddy', email: 'manager@banksmart.demo', scope: 'Tech Corridor Branch (BLR-002)' },
  { role: 'EMPLOYEE', label: 'Employee', name: 'Karthik Sharma', email: 'employee@banksmart.demo', scope: 'Learning & AI Assistant' },
];

export const LoginPage: React.FC = () => {
  const { login, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('employee@banksmart.demo');
  const [password, setPassword] = useState('Password@123');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>(DEMO_FALLBACK_ACCOUNTS);

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  useEffect(() => {
    api
      .get('/auth/demo-accounts')
      .then((res) => {
        if (Array.isArray(res.data?.accounts) && res.data.accounts.length > 0) {
          setDemoAccounts(res.data.accounts);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const profile = await login(email.trim(), password);
      showToast('success', `Welcome back, ${profile.fullName}`, `Signed in to ${profile.roleDisplayName} portal`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      showToast('error', 'Sign In Failed', getApiError(err, 'Invalid credentials or backend unreachable.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (acc: DemoAccount) => {
    setEmail(acc.email);
    setPassword('Password@123');
    setSubmitting(true);
    try {
      const profile = await login(acc.email, 'Password@123');
      showToast('success', `Demo Login: ${profile.roleDisplayName}`, `Signed in as ${profile.fullName}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      showToast('error', 'Demo Sign In Failed', getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50">
      {/* Left Enterprise Banking Hero */}
      <div className="relative hidden lg:flex lg:col-span-6 flex-col justify-between bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-12 text-white overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal-500/15 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 shadow-lg">
            <Landmark className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight">BankSmart LMS</p>
            <p className="text-xs font-medium text-teal-300">Intelligent Banking Learning &amp; Compliance</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1 text-xs font-semibold text-teal-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Enterprise Compliance Education Platform
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight">
            Empowering Every Branch with Compliant Banking Mastery.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Unified training academy for KYC, AML, Cybersecurity, Banking Operations, and Regulatory Excellence —
            complete with five role-based portals, automatic certifications, and a grounded AI Learning Assistant.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-3">
            {[
              { icon: ShieldCheck, title: 'Strict Role & Branch Isolation', desc: 'RBAC, session revocation, audit trails, and branch-scoped analytics.' },
              { icon: BookOpenCheck, title: '8 Core Banking Modules', desc: 'KYC, AML, Cyber, Privacy, Operations, Lending, Service & Governance.' },
              { icon: Sparkles, title: 'Grounded AI Assistant & Quiz Studio', desc: 'Source-cited Q&A, draft MCQs with human approval, and skill gap analysis.' },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-sm">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{f.title}</p>
                    <p className="text-xs text-slate-300/90 mt-0.5">{f.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Demonstration Platform · Synthetic Data Only · Never processes real customer or financial records.
        </p>
      </div>

      {/* Right Sign In + Demo Role Switcher */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-6">
        <div className="mx-auto w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-bold text-navy-900">BankSmart LMS</p>
              <p className="text-xs text-slate-500">Banking Learning &amp; Compliance</p>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-navy-900">Sign in to your portal</h2>
          <p className="mt-1.5 text-sm text-slate-500">Enter your BankSmart credentials or select a demo role below.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-10"
                  placeholder="name@banksmart.demo"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-10 pr-10"
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Signing in...' : 'Sign In Securely'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Role-Based Quick Demo Login */}
          <div className="mt-8">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                One-Click Role Demo Login
              </p>
              <span className="text-[11px] font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                Password: Password@123
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickDemo(acc)}
                  className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left shadow-sm transition hover:border-teal-400 hover:bg-teal-50/40 disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-navy-900">{acc.label}</span>
                      <span className="text-xs text-slate-400">· {acc.name}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">{acc.scope} — {acc.email}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-teal-600 transition" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
