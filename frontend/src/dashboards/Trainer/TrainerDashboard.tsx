import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Sparkles, Award, Users, CheckSquare, Plus, ArrowRight } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSkeleton, PageHeader, StatCard, StatusBadge } from '../../components/ui';
import { formatCategory } from '../../types';

export const TrainerDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/analytics/dashboard'), api.get('/assessments/submissions/recent')])
      .then(([dashRes, subRes]) => {
        setData(dashRes.data);
        setSubmissions(subRes.data.submissions || []);
      })
      .catch((err) => showToast('error', 'Failed to load trainer studio', getApiError(err)))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading || !data) return <LoadingSkeleton />;
  const { summary, trainerCourses } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trainer Curriculum Studio"
        subtitle="Author banking modules, upload PDFs & videos, review learner assessments, and approve AI-generated quiz drafts."
        badge={<Badge variant="blue">Trainer Studio</Badge>}
        actions={
          <>
            <Link to="/ai-assistant" className="btn-teal"><Sparkles className="h-4 w-4" /> AI Quiz Studio</Link>
            <Link to="/courses" className="btn-primary"><Plus className="h-4 w-4" /> Create / Manage Courses</Link>
          </>
        }
      />

      {/* Pending Human Approval Callout */}
      {summary.draftQuestionsPending > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/50 p-5 shadow-card">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <CheckSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900">
                {summary.draftQuestionsPending} AI-Generated Quiz Question(s) Awaiting Human Review
              </h3>
              <p className="text-xs text-amber-800/80 mt-0.5">
                Draft MCQs are hidden from learners until a Trainer reviews and approves them inside the course assessment tab.
              </p>
            </div>
          </div>
          <Link to="/courses" className="btn-primary bg-amber-700 hover:bg-amber-800 shrink-0 text-xs">
            Review Drafts <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Trainer Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Courses" value={summary.publishedCourses} subtitle={`${summary.totalCourses} total courses`} icon={BookOpen} accent="navy" />
        <StatCard label="Total Enrollments" value={summary.totalEnrollments} subtitle={`${summary.completedEnrollments} completed`} icon={Users} accent="teal" />
        <StatCard label="Pass Rate" value={`${summary.assessmentPassRate}%`} subtitle={`Avg score: ${summary.avgAssessmentScore}%`} icon={Award} accent="emerald" />
        <StatCard label="AI Drafts Pending" value={summary.draftQuestionsPending} subtitle="Requires trainer approval" icon={Sparkles} accent="amber" />
      </div>

      {/* Course Portfolio Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-navy-900">Course Portfolio</h2>
          <Link to="/courses" className="text-xs font-semibold text-teal-700 hover:underline">Manage All Courses</Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {trainerCourses.slice(0, 6).map((c: any) => (
            <Link
              key={c.id}
              to={`/courses/${c.id}`}
              className="card p-5 flex flex-col justify-between transition hover:shadow-elevated hover:border-teal-300 group"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={c.isMandatory ? 'teal' : 'slate'}>{c.code}</Badge>
                  <StatusBadge status={c.status} />
                </div>
                <h3 className="mt-3 text-base font-bold text-navy-900 group-hover:text-teal-700 transition">{c.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{formatCategory(c.category)}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>{c._count.modules} modules</span>
                <span>{c._count.enrollments} learners</span>
                <span className="font-semibold text-teal-700">{c._count.certificates} certified</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Learner Assessment Submissions */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-navy-900">Recent Assessment Submissions</h3>
          <p className="text-xs text-slate-500">Latest graded employee attempts across banking modules</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Learner</th>
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Attempt</th>
                <th className="px-5 py-3">Score</th>
                <th className="px-5 py-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {submissions.slice(0, 8).map((s: any) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-navy-900">{s.user.fullName}</td>
                  <td className="px-5 py-3 text-slate-600">{s.assessment.course.code} — {s.assessment.course.title}</td>
                  <td className="px-5 py-3 text-slate-500">#{s.attemptNumber}</td>
                  <td className="px-5 py-3 font-bold tabular-nums">{s.score}%</td>
                  <td className="px-5 py-3">
                    <Badge variant={s.passed ? 'green' : 'red'}>{s.passed ? 'PASSED' : 'NEEDS RETAKE'}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
