import React, { useEffect, useState } from 'react';
import { Award, Printer, ShieldCheck, Landmark } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, LoadingSkeleton, Modal, PageHeader } from '../components/ui';
import { formatCategory, formatDate } from '../types';

export const CertificatesPage: React.FC = () => {
  const { showToast } = useToast();
  const [certs, setCerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);

  useEffect(() => {
    api
      .get('/certificates')
      .then((res) => setCerts(res.data.certificates || []))
      .catch((err) => showToast('error', 'Failed to load certificates', getApiError(err)))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Training Certificates"
        subtitle="Verified digital compliance certificates issued automatically upon passing course assessments."
      />

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : certs.length === 0 ? (
        <EmptyState icon={Award} title="No certificates issued yet" description="Pass a course assessment to automatically unlock your downloadable certificate." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {certs.map((cert) => (
            <div key={cert.id} className="card overflow-hidden flex flex-col justify-between hover:shadow-elevated transition">
              <div className="bg-gradient-to-br from-navy-900 to-teal-800 p-5 text-white">
                <div className="flex items-center justify-between">
                  <Award className="h-7 w-7 text-teal-300" />
                  <Badge className="bg-white/15 text-white border-white/20">Score {cert.score}%</Badge>
                </div>
                <h3 className="mt-3 text-base font-bold leading-snug">{cert.course.title}</h3>
                <p className="text-xs text-teal-200 mt-0.5">{cert.course.code} · {formatCategory(cert.course.category)}</p>
              </div>
              <div className="p-5 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between"><span>Recipient</span><span className="font-semibold text-navy-900">{cert.user.fullName}</span></div>
                <div className="flex justify-between"><span>Certificate ID</span><span className="font-mono text-navy-800">{cert.certificateNumber}</span></div>
                <div className="flex justify-between"><span>Issued Date</span><span>{formatDate(cert.issuedAt)}</span></div>
                <div className="flex justify-between"><span>Verification</span><span className="font-mono text-teal-700">{cert.verificationCode}</span></div>
                <button onClick={() => setSelected(cert)} className="btn-primary w-full mt-3 text-xs py-2">
                  <Printer className="h-3.5 w-3.5" /> View &amp; Print Certificate
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Official Training Certificate" size="xl">
        {selected && (
          <div className="space-y-4">
            <div className="rounded-2xl border-4 border-double border-navy-800 bg-gradient-to-br from-white via-slate-50 to-teal-50/40 p-8 sm:p-10 text-center">
              <div className="flex items-center justify-center gap-2 text-navy-900">
                <Landmark className="h-7 w-7 text-teal-600" />
                <span className="text-lg font-extrabold tracking-tight uppercase">BankSmart National Bank (Demo)</span>
              </div>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-teal-700">
                Certificate of Banking Compliance Completion
              </p>

              <p className="mt-6 text-sm text-slate-500">This certifies that</p>
              <h2 className="mt-1 text-3xl font-extrabold text-navy-900">{selected.user.fullName}</h2>
              <p className="text-xs text-slate-500 mt-1">{selected.user.employeeCode} · {selected.user.jobTitle} · {selected.user.branch?.name || 'HQ'}</p>

              <p className="mt-6 text-sm text-slate-500">has successfully completed and passed</p>
              <h3 className="mt-1 text-xl font-bold text-teal-800">{selected.course.title}</h3>
              <p className="text-xs font-semibold text-navy-700 mt-1">Course Code: {selected.course.code} · Final Score: {selected.score}%</p>

              <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-3 gap-4 text-xs text-slate-600">
                <div>
                  <p className="font-bold text-navy-900">{formatDate(selected.issuedAt)}</p>
                  <p className="text-[11px] text-slate-400">Issued On</p>
                </div>
                <div className="flex flex-col items-center">
                  <ShieldCheck className="h-6 w-6 text-teal-600" />
                  <p className="font-mono text-[11px] font-bold text-navy-900 mt-1">{selected.verificationCode}</p>
                </div>
                <div>
                  <p className="font-mono font-bold text-navy-900">{selected.certificateNumber}</p>
                  <p className="text-[11px] text-slate-400">Certificate No.</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <button onClick={() => setSelected(null)} className="btn-secondary">Close</button>
              <button onClick={() => window.print()} className="btn-teal">
                <Printer className="h-4 w-4" /> Print / Save as PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
