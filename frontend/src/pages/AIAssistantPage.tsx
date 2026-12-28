import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Send, BookOpen, ShieldAlert, Lightbulb, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, PageHeader } from '../components/ui';
import { formatCategory } from '../types';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ courseCode: string; courseTitle: string; module: string; title: string; snippet: string }>;
  provider?: string;
  disclaimer?: string;
}

const SUGGESTIONS = [
  'When is Enhanced Due Diligence (EDD) required in KYC?',
  'What are the three stages of money laundering and what is no tipping off?',
  'Explain dual-custody and maker-checker controls.',
  'How should I respond to an urgent phishing wire email?',
  'What does the principle of least privilege mean?',
];

export const AIAssistantPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [status, setStatus] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Hello! I am your **BankSmart AI Learning Assistant**. Ask me anything about your authorized banking & compliance courses — I always cite approved course materials and never invent policies or make live banking decisions.',
      provider: 'demo',
    },
  ]);

  const [skillGaps, setSkillGaps] = useState<any>(null);
  const [quizCourseId, setQuizCourseId] = useState('');
  const [quizCount, setQuizCount] = useState(3);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  const canGenerateQuiz = user && ['SUPER_ADMIN', 'BANK_ADMIN', 'TRAINER'].includes(user.role);

  useEffect(() => {
    Promise.all([api.get('/ai/status'), api.get('/courses'), api.get('/ai/skill-gaps')])
      .then(([sRes, cRes, gRes]) => {
        setStatus(sRes.data);
        setCourses(cRes.data.courses || []);
        if (cRes.data.courses?.[0]?.id) setQuizCourseId(cRes.data.courses[0].id);
        setSkillGaps(gRes.data);
      })
      .catch(() => {});
  }, []);

  const ask = async (textToAsk?: string) => {
    const q = (textToAsk ?? question).trim();
    if (!q || sending) return;
    setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setSending(true);
    try {
      const { data } = await api.post('/ai/assistant', {
        question: q,
        courseId: selectedCourseId || undefined,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.answer,
          sources: data.sources,
          provider: data.provider,
          disclaimer: data.disclaimer,
        },
      ]);
    } catch (err) {
      showToast('error', 'AI Assistant Error', getApiError(err));
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Sorry, I encountered an error accessing authorized course materials. Please try again.' },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!quizCourseId) return;
    setGeneratingQuiz(true);
    try {
      const { data } = await api.post('/ai/generate-quiz', { courseId: quizCourseId, count: quizCount });
      showToast('success', 'Draft MCQs Created', `${data.draftQuestions.length} draft question(s) queued for trainer approval.`);
    } catch (err) {
      showToast('error', 'Quiz Generation Failed', getApiError(err));
    } finally {
      setGeneratingQuiz(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Learning & Intelligence Hub"
        subtitle="Source-cited curriculum assistant, AI skill gap diagnostics, personalized recommendations, and trainer draft quiz generator."
        badge={
          <Badge variant="teal">
            <Sparkles className="h-3 w-3" />
            {status?.demoMode === false ? 'OpenAI Live Mode' : 'Grounded Demo Mode'}
          </Badge>
        }
      />

      {/* Safety Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
        <Info className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
        <p>
          <strong>AI Safety Boundary:</strong> Responses are strictly restricted to your authorized LMS course materials and never perform real KYC, AML, fraud, lending, or financial decisions. Generated quiz questions always require human Trainer approval before publishing.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chat Panel */}
        <div className="card lg:col-span-7 flex flex-col h-[620px] overflow-hidden">
          <div className="border-b border-slate-100 bg-navy-900 px-5 py-3.5 text-white flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-teal-300" />
              <div>
                <p className="text-sm font-bold leading-tight">AI Learning Assistant</p>
                <p className="text-[11px] text-slate-300">Answers grounded in approved course content</p>
              </div>
            </div>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="rounded-lg bg-white/10 border border-white/20 px-2.5 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="" className="text-slate-900">All Authorized Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id} className="text-slate-900">{c.code}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/60">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                    m.role === 'user'
                      ? 'bg-navy-800 text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.text}</div>
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Authorized Source References</p>
                      {m.sources.map((s, si) => (
                        <div key={si} className="rounded-lg bg-teal-50/70 border border-teal-100 px-2.5 py-1.5 text-[11px] text-slate-700">
                          <span className="font-bold text-teal-800">{s.courseCode}</span> · {s.module} · <span className="font-medium">{s.title}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {m.provider && m.role === 'assistant' && (
                    <p className="mt-2 text-[10px] text-slate-400">Engine: {m.provider}</p>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 text-xs text-slate-500 animate-pulse">
                  Searching authorized course materials...
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 bg-white p-3 space-y-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {SUGGESTIONS.slice(0, 3).map((s) => (
                <button
                  key={s}
                  onClick={() => ask(s)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-600 hover:border-teal-400 hover:bg-teal-50 transition"
                >
                  {s}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask();
              }}
              className="flex gap-2"
            >
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about KYC, AML, dual-custody, phishing, privacy..."
                className="input-field flex-1"
              />
              <button type="submit" disabled={sending || !question.trim()} className="btn-teal px-4">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Right Side: Skill Gap Analysis, Recommendations & Trainer AI Quiz Generator */}
        <div className="lg:col-span-5 space-y-5">
          {canGenerateQuiz && (
            <div className="card p-5 border-t-4 border-t-teal-600">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-teal-600" /> AI Quiz Generator (Trainer Review Required)
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Generate draft multiple-choice questions strictly from course lessons. Drafts stay hidden until approved.
              </p>
              <div className="mt-3 space-y-3">
                <select value={quizCourseId} onChange={(e) => setQuizCourseId(e.target.value)} className="input-field text-xs">
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
                  ))}
                </select>
                <div className="flex items-center gap-3">
                  <select value={quizCount} onChange={(e) => setQuizCount(Number(e.target.value))} className="input-field w-32 text-xs">
                    <option value={2}>2 Drafts</option>
                    <option value={3}>3 Drafts</option>
                    <option value={4}>4 Drafts</option>
                  </select>
                  <button onClick={handleGenerateQuiz} disabled={generatingQuiz} className="btn-teal flex-1 text-xs py-2.5">
                    {generatingQuiz ? 'Generating Drafts...' : 'Generate Draft MCQs'}
                  </button>
                </div>
                {quizCourseId && (
                  <Link to={`/courses/${quizCourseId}`} className="block text-center text-xs font-semibold text-teal-700 hover:underline">
                    Open course assessment tab to approve drafts →
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Skill Gap Analysis */}
          <div className="card p-5">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> AI Skill Gap Analysis
            </h3>
            {skillGaps?.gaps?.length > 0 ? (
              <div className="space-y-2.5">
                {skillGaps.gaps.slice(0, 4).map((g: any) => (
                  <Link key={g.courseId} to={`/courses/${g.courseId}`} className="block rounded-xl border border-slate-200 p-3 hover:border-teal-400 transition">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-navy-900">{g.courseCode}</span>
                      <Badge variant={g.severity === 'HIGH' ? 'red' : g.severity === 'MEDIUM' ? 'amber' : 'blue'}>{g.severity}</Badge>
                    </div>
                    <p className="text-xs font-medium text-slate-700 mt-1">{g.reason}</p>
                    <p className="text-[11px] text-teal-700 mt-1">{g.recommendedAction}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> No critical knowledge gaps identified right now.
              </div>
            )}
          </div>

          {/* Learning Recommendations */}
          <div className="card p-5">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2 mb-3">
              <Lightbulb className="h-4 w-4 text-teal-600" /> Recommended Learning Paths
            </h3>
            <div className="space-y-2">
              {skillGaps?.recommendations?.slice(0, 4).map((r: any, idx: number) => (
                <Link key={`${r.courseId}-${idx}`} to={`/courses/${r.courseId}`} className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50 transition">
                  {r.type === 'REMEDIATION' ? <ShieldAlert className="h-4 w-4 text-red-500 shrink-0 mt-0.5" /> : <BookOpen className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-navy-900">{r.courseCode} — {r.courseTitle}</p>
                    <p className="text-[11px] text-slate-500">{formatCategory(r.category)} · {r.reason}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
