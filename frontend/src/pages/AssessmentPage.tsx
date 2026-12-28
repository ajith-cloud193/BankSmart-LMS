import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton } from '../components/ui';

export const AssessmentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [assessment, setAssessment] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(1200);
  const [startedAt] = useState<number>(Date.now());

  useEffect(() => {
    if (!id) return;
    api
      .get(`/assessments/${id}`)
      .then((res) => {
        setAssessment(res.data.assessment);
        setSecondsLeft((res.data.assessment.timeLimitMinutes || 20) * 60);
      })
      .catch((err) => showToast('error', 'Failed to load assessment', getApiError(err)))
      .finally(() => setLoading(false));
  }, [id, showToast]);

  useEffect(() => {
    if (result || loading) return;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [result, loading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessment) return;
    const approvedQuestions = assessment.questions.filter((q: any) => !q.status || q.status === 'APPROVED');
    if (Object.keys(answers).length < approvedQuestions.length) {
      showToast('warning', 'Incomplete Assessment', 'Please answer all questions before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const durationSec = Math.round((Date.now() - startedAt) / 1000);
      const { data } = await api.post(`/assessments/${id}/submit`, { answers, durationSec });
      setResult(data);
      showToast(
        data.passed ? 'success' : 'warning',
        data.passed ? `Passed with ${data.score}%!` : `Scored ${data.score}%`,
        data.passed ? 'Your certificate has been generated.' : `Passing threshold is ${data.passScore}%.`
      );
    } catch (err) {
      showToast('error', 'Submission Failed', getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !assessment) return <LoadingSkeleton />;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const visibleQuestions = assessment.questions.filter((q: any) => !q.status || q.status === 'APPROVED');

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link to={`/courses/${assessment.course.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {assessment.course.code}
        </Link>
        {!result && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-bold text-white tabular-nums">
            <Clock className="h-3.5 w-3.5 text-teal-300" />
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
        )}
      </div>

      <div className="card p-6 border-t-4 border-t-navy-900">
        <Badge variant="teal">{assessment.course.code}</Badge>
        <h1 className="mt-2 text-2xl font-bold text-navy-900">{assessment.title}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {assessment.description} · Pass Threshold: <span className="font-semibold text-navy-800">{assessment.passScore}%</span>
        </p>
      </div>

      {result ? (
        <div className="space-y-5">
          <div className={`card p-8 text-center border-2 ${result.passed ? 'border-emerald-300 bg-emerald-50/40' : 'border-red-300 bg-red-50/40'}`}>
            <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${result.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              {result.passed ? <Award className="h-8 w-8" /> : <XCircle className="h-8 w-8" />}
            </div>
            <h2 className="mt-4 text-3xl font-extrabold text-navy-900 tabular-nums">{result.score}%</h2>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {result.passed ? 'Congratulations! Assessment Passed.' : `Below passing threshold (${result.passScore}%). Please review and retry.`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {result.submission.correctCount} of {result.submission.totalQuestions} correct · Attempt #{result.submission.attemptNumber}
            </p>
            <div className="mt-6 flex justify-center gap-3 flex-wrap">
              {result.passed && result.certificate && (
                <Link to="/certificates" className="btn-teal">
                  <Award className="h-4 w-4" /> View &amp; Download Certificate
                </Link>
              )}
              <button onClick={() => { setResult(null); setAnswers({}); }} className="btn-secondary">
                <RotateCcw className="h-4 w-4" /> Retake Assessment
              </button>
              <Link to={`/courses/${assessment.course.id}`} className="btn-primary">Return to Course</Link>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wider">Detailed Answer Review</h3>
            {result.feedback.map((f: any, i: number) => (
              <div key={f.questionId} className={`card p-4 border-l-4 ${f.isCorrect ? 'border-l-emerald-500' : 'border-l-red-500'}`}>
                <div className="flex items-start gap-2.5">
                  {f.isCorrect ? <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" /> : <XCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />}
                  <div>
                    <p className="text-sm font-semibold text-navy-900">Q{i + 1}. {f.prompt}</p>
                    {f.explanation && <p className="mt-1.5 text-xs text-slate-600">{f.explanation}</p>}
                    {f.sourceRef && <p className="mt-1 text-[11px] text-slate-400">Source: {f.sourceRef}</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {visibleQuestions.map((q: any, idx: number) => (
            <div key={q.id} className="card p-5">
              <p className="text-sm font-bold text-navy-900">
                <span className="text-teal-600 mr-2">Q{idx + 1}.</span>
                {q.prompt}
              </p>
              <div className="mt-3 space-y-2">
                {q.options.map((opt: string, oi: number) => {
                  const selected = answers[q.id] === oi;
                  return (
                    <label
                      key={oi}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-sm cursor-pointer transition ${
                        selected ? 'border-teal-500 bg-teal-50/70 font-medium text-navy-900' : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={selected}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                        className="text-teal-600 focus:ring-teal-500"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="btn-teal px-8 py-3">
              {submitting ? 'Grading...' : 'Submit Assessment'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
