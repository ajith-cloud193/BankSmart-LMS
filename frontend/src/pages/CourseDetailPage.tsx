import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Video,
  CheckCircle2,
  Award,
  Sparkles,
  Plus,
  Upload,
  Check,
  X,
  ClipboardList,
  Users,
} from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton, Modal, ProgressBar, StatusBadge } from '../components/ui';
import { formatCategory } from '../types';

export const CourseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [payload, setPayload] = useState<any>(null);
  const [assessmentData, setAssessmentData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'curriculum' | 'assessment' | 'learners'>('curriculum');

  const [moduleModal, setModuleModal] = useState(false);
  const [lessonModal, setLessonModal] = useState<string | null>(null);
  const [modTitle, setModTitle] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [lessonForm, setLessonForm] = useState({ title: '', contentType: 'ARTICLE', contentBody: '', resourceUrl: '', durationMinutes: 15 });
  const [generatingAI, setGeneratingAI] = useState(false);
  const [uploading, setUploading] = useState(false);

  const canManage = user && ['SUPER_ADMIN', 'BANK_ADMIN', 'TRAINER'].includes(user.role);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/courses/${id}`);
      setPayload(data);
      const firstAssessment = data.course?.assessments?.[0];
      if (firstAssessment) {
        const aRes = await api.get(`/assessments/${firstAssessment.id}`);
        setAssessmentData(aRes.data.assessment);
      }
    } catch (err) {
      showToast('error', 'Failed to load course', getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/courses/${id}/modules`, { title: modTitle, description: modDesc });
      showToast('success', 'Module Added');
      setModuleModal(false);
      setModTitle('');
      setModDesc('');
      load();
    } catch (err) {
      showToast('error', 'Failed to add module', getApiError(err));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await api.post('/courses/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setLessonForm((prev) => ({ ...prev, resourceUrl: data.url }));
      showToast('success', 'Material Uploaded', data.originalName);
    } catch (err) {
      showToast('error', 'Upload Failed', getApiError(err));
    } finally {
      setUploading(false);
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonModal) return;
    try {
      await api.post(`/courses/modules/${lessonModal}/lessons`, {
        ...lessonForm,
        durationMinutes: Number(lessonForm.durationMinutes),
      });
      showToast('success', 'Lesson Added');
      setLessonModal(null);
      setLessonForm({ title: '', contentType: 'ARTICLE', contentBody: '', resourceUrl: '', durationMinutes: 15 });
      load();
    } catch (err) {
      showToast('error', 'Failed to add lesson', getApiError(err));
    }
  };

  const handleGenerateAIQuiz = async () => {
    setGeneratingAI(true);
    try {
      const { data } = await api.post('/ai/generate-quiz', { courseId: id, count: 3 });
      showToast('success', 'AI Draft Questions Generated', data.message);
      setTab('assessment');
      load();
    } catch (err) {
      showToast('error', 'AI Generation Failed', getApiError(err));
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleQuestionDecision = async (questionId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await api.patch(`/assessments/questions/${questionId}/status`, { status });
      showToast('success', `Question ${status === 'APPROVED' ? 'Approved & Published' : 'Rejected'}`);
      load();
    } catch (err) {
      showToast('error', 'Action Failed', getApiError(err));
    }
  };

  if (loading || !payload) return <LoadingSkeleton />;
  const { course, myEnrollment, completedLessonIds, myCertificate, learnerEnrollments, draftQuestionCount } = payload;
  const firstLessonId = course.modules?.[0]?.lessons?.[0]?.id;
  const firstAssessment = course.assessments?.[0];

  return (
    <div className="space-y-6">
      <Link to="/courses" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Course Catalog
      </Link>

      {/* Course Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-6 sm:p-8 text-white shadow-elevated">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <Badge className="bg-teal-500/20 text-teal-200 border-teal-400/30">{course.code}</Badge>
              <Badge className="bg-white/10 text-white border-white/20">{formatCategory(course.category)}</Badge>
              {course.isMandatory && <Badge className="bg-red-500/20 text-red-200 border-red-400/30">Mandatory Compliance</Badge>}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{course.title}</h1>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">{course.description}</p>
            <p className="mt-3 text-xs text-slate-400">
              Trainer: <span className="text-white font-medium">{course.trainer?.fullName}</span> · {course.durationMinutes} min · Pass threshold: {course.passScore}%
            </p>
          </div>

          <div className="flex flex-col gap-2.5 min-w-[220px]">
            {firstLessonId && (
              <Link to={`/learn/${course.id}/${firstLessonId}`} className="btn-teal w-full justify-center">
                <BookOpen className="h-4 w-4" /> Start / Resume Learning
              </Link>
            )}
            {firstAssessment && (
              <Link to={`/assessments/${firstAssessment.id}`} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition">
                <ClipboardList className="h-4 w-4" /> Take Assessment
              </Link>
            )}
            {myCertificate && (
              <Link to="/certificates" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500/20 border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-emerald-200">
                <Award className="h-4 w-4" /> Certificate Earned ({myCertificate.score}%)
              </Link>
            )}
          </div>
        </div>

        {myEnrollment && (
          <div className="mt-6 pt-5 border-t border-white/10 max-w-md">
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>Your Progress</span>
              <span className="font-bold text-teal-300">{myEnrollment.progressPercent}%</span>
            </div>
            <ProgressBar value={myEnrollment.progressPercent} color="bg-teal-400" showLabel={false} />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        {[
          { key: 'curriculum', label: 'Curriculum & Materials', icon: BookOpen },
          { key: 'assessment', label: `Assessment${draftQuestionCount > 0 && canManage ? ` (${draftQuestionCount} AI drafts)` : ''}`, icon: ClipboardList },
          ...(user?.role !== 'EMPLOYEE' ? [{ key: 'learners', label: `Learners (${learnerEnrollments.length})`, icon: Users }] : []),
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as any)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                tab === t.key ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500 hover:text-navy-900'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Curriculum Tab */}
      {tab === 'curriculum' && (
        <div className="space-y-4">
          {course.objectives?.length > 0 && (
            <div className="card p-5">
              <h3 className="text-sm font-bold text-navy-900 mb-2">Learning Objectives</h3>
              <ul className="grid sm:grid-cols-2 gap-2 text-xs text-slate-600">
                {course.objectives.map((obj: string, i: number) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {canManage && (
            <div className="flex justify-end">
              <button onClick={() => setModuleModal(true)} className="btn-secondary text-xs">
                <Plus className="h-3.5 w-3.5" /> Add Module
              </button>
            </div>
          )}

          {course.modules?.map((mod: any) => (
            <div key={mod.id} className="card overflow-hidden">
              <div className="flex items-center justify-between bg-slate-50 px-5 py-3.5 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-navy-900">{mod.title}</h3>
                  {mod.description && <p className="text-xs text-slate-500">{mod.description}</p>}
                </div>
                {canManage && (
                  <button onClick={() => setLessonModal(mod.id)} className="btn-secondary text-xs py-1.5 px-3">
                    <Plus className="h-3.5 w-3.5" /> Add Lesson
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-100">
                {mod.lessons?.map((l: any) => {
                  const done = completedLessonIds.includes(l.id);
                  const Icon = l.contentType === 'VIDEO' ? Video : l.contentType === 'PDF' ? FileText : BookOpen;
                  return (
                    <Link
                      key={l.id}
                      to={`/learn/${course.id}/${l.id}`}
                      className="flex items-center justify-between px-5 py-3.5 hover:bg-teal-50/40 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${done ? 'bg-emerald-50 text-emerald-600' : 'bg-navy-50 text-navy-700'}`}>
                          {done ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-navy-900">{l.title}</p>
                          <p className="text-xs text-slate-500">{l.contentType} · {l.durationMinutes} min</p>
                        </div>
                      </div>
                      <Badge variant={done ? 'green' : 'slate'}>{done ? 'Completed' : 'Open'}</Badge>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assessment & AI Quiz Generator Tab */}
      {tab === 'assessment' && assessmentData && (
        <div className="space-y-4">
          <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-navy-900">{assessmentData.title}</h3>
              <p className="text-xs text-slate-500">
                Pass Score: {assessmentData.passScore}% · Time Limit: {assessmentData.timeLimitMinutes} min · {assessmentData.questions.length} question(s)
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {canManage && (
                <button onClick={handleGenerateAIQuiz} disabled={generatingAI} className="btn-teal text-xs">
                  <Sparkles className="h-3.5 w-3.5" /> {generatingAI ? 'Generating...' : 'AI Generate Draft MCQs'}
                </button>
              )}
              <Link to={`/assessments/${assessmentData.id}`} className="btn-primary text-xs">
                Open Quiz Player
              </Link>
            </div>
          </div>

          {canManage && (
            <div className="space-y-3">
              {assessmentData.questions.map((q: any, idx: number) => (
                <div key={q.id} className={`card p-4 border-l-4 ${q.status === 'DRAFT' ? 'border-l-amber-400 bg-amber-50/20' : q.status === 'REJECTED' ? 'border-l-red-400 opacity-70' : 'border-l-teal-500'}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-xs font-bold text-slate-400">Q{idx + 1}</span>
                        <StatusBadge status={q.status} />
                        {q.isAiGenerated && <Badge variant="teal"><Sparkles className="h-3 w-3" /> AI Generated</Badge>}
                      </div>
                      <p className="text-sm font-semibold text-navy-900">{q.prompt}</p>
                      <ul className="mt-2 space-y-1 text-xs">
                        {q.options.map((opt: string, oi: number) => (
                          <li key={oi} className={oi === q.correctIndex ? 'font-bold text-emerald-700' : 'text-slate-600'}>
                            {oi === q.correctIndex ? '✓ ' : '○ '}{opt}
                          </li>
                        ))}
                      </ul>
                      {q.sourceRef && <p className="mt-2 text-[11px] text-slate-400">Source: {q.sourceRef}</p>}
                    </div>

                    {q.status === 'DRAFT' && (
                      <div className="flex gap-1.5 shrink-0">
                        <button onClick={() => handleQuestionDecision(q.id, 'APPROVED')} className="btn-teal text-xs py-1.5 px-2.5">
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button onClick={() => handleQuestionDecision(q.id, 'REJECTED')} className="btn-danger text-xs py-1.5 px-2.5">
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Learners Progress Tab */}
      {tab === 'learners' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Branch</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {learnerEnrollments.map((en: any) => (
                  <tr key={en.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-navy-900">{en.user.fullName} <span className="text-xs text-slate-400">({en.user.employeeCode})</span></td>
                    <td className="px-5 py-3 text-slate-600">{en.user.branch?.name || '—'}</td>
                    <td className="px-5 py-3"><StatusBadge status={en.status} /></td>
                    <td className="px-5 py-3 w-44"><ProgressBar value={en.progressPercent} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={moduleModal} onClose={() => setModuleModal(false)} title="Add Course Module">
        <form onSubmit={handleAddModule} className="space-y-4">
          <input placeholder="Module title" value={modTitle} onChange={(e) => setModTitle(e.target.value)} className="input-field" required />
          <textarea rows={2} placeholder="Short description (optional)" value={modDesc} onChange={(e) => setModDesc(e.target.value)} className="input-field" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModuleModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-teal">Save Module</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!lessonModal} onClose={() => setLessonModal(null)} title="Add Learning Material / Lesson" size="lg">
        <form onSubmit={handleAddLesson} className="space-y-4">
          <input placeholder="Lesson title" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} className="input-field" required />
          <div className="grid grid-cols-2 gap-3">
            <select value={lessonForm.contentType} onChange={(e) => setLessonForm({ ...lessonForm, contentType: e.target.value })} className="input-field">
              <option value="ARTICLE">Article / Reading</option>
              <option value="PDF">PDF Document</option>
              <option value="VIDEO">Training Video</option>
              <option value="DOCUMENT">Reference Document</option>
            </select>
            <input type="number" min={1} value={lessonForm.durationMinutes} onChange={(e) => setLessonForm({ ...lessonForm, durationMinutes: Number(e.target.value) })} className="input-field" placeholder="Minutes" />
          </div>
          <textarea rows={4} placeholder="Lesson text content (used by learners & grounded AI Assistant)..." value={lessonForm.contentBody} onChange={(e) => setLessonForm({ ...lessonForm, contentBody: e.target.value })} className="input-field" required />
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 truncate">
              {lessonForm.resourceUrl ? `Attached: ${lessonForm.resourceUrl}` : 'Optional: Upload PDF, Video, or Reference File'}
            </div>
            <label className="btn-secondary text-xs py-1.5 px-3 cursor-pointer shrink-0">
              <Upload className="h-3.5 w-3.5" /> {uploading ? 'Uploading...' : 'Upload'}
              <input type="file" className="hidden" onChange={handleFileUpload} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLessonModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-teal">Save Lesson</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
