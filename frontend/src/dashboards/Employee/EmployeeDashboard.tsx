import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Award, Sparkles, PlayCircle, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, LoadingSkeleton, ProgressBar, StatCard, StatusBadge } from '../../components/ui';
import { formatCategory, formatDate } from '../../types';

export const EmployeeDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [skillGaps, setSkillGaps] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/analytics/dashboard'), api.get('/ai/skill-gaps')])
      .then(([dashRes, aiRes]) => {
        setData(dashRes.data);
        setSkillGaps(aiRes.data);
      })
      .catch((err) => showToast('error', 'Failed to load learning dashboard', getApiError(err)))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading || !data) return <LoadingSkeleton />;
  const { summary, enrollments, certificates, recentSubmissions } = data;
  const activeEnrollments = enrollments.filter((e: any) => e.status !== 'COMPLETED');

  return (
    <div className="space-y-6">
      {/* Personalized Learner Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-teal-900 p-6 sm:p-8 text-white shadow-elevated">
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-teal-400/20 blur-2xl" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <Badge className="bg-teal-400/20 text-teal-200 border-teal-300/30 mb-3">Employee Learning Portal</Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.fullName.split(' ')[0]}!
            </h1>
            <p className="mt-2 text-sm text-slate-200">
              You have completed <span className="font-bold text-teal-300">{summary.completedCourses} of {summary.assignedCourses}</span> assigned courses.
              {summary.overdueCourses > 0
                ? ` Please prioritize ${summary.overdueCourses} overdue mandatory module(s).`
                : ' Great work keeping your compliance training up to date!'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/courses" className="btn-teal"><PlayCircle className="h-4 w-4" /> Continue Learning</Link>
              <Link to="/ai-assistant" className="inline-flex items-center gap-2 rounded-lg bg-white/10 border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition">
                <Sparkles className="h-4 w-4 text-teal-300" /> Ask AI Assistant
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/10 border border-white/15 px-7 py-5 backdrop-blur-sm shrink-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-200">Overall Progress</span>
            <span className="mt-1 text-4xl font-extrabold tabular-nums">{summary.avgProgress}%</span>
            <span className="mt-1 text-xs text-slate-300">{summary.certificatesEarned} certificate(s) earned</span>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Assigned Courses" value={summary.assignedCourses} subtitle={`${summary.inProgressCourses} in progress`} icon={BookOpen} accent="navy" />
        <StatCard label="Completed" value={summary.completedCourses} subtitle="Passed & certified" icon={CheckCircle2} accent="teal" />
        <StatCard label="Overdue Mandatory" value={summary.overdueCourses} subtitle="Prioritize completion" icon={AlertTriangle} accent="red" />
        <StatCard label="Avg Quiz Score" value={`${summary.avgAssessmentScore}%`} subtitle={`${summary.certificatesEarned} certificates`} icon={Award} accent="emerald" />
      </div>

      {/* Continue Learning Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-navy-900">Your Active Courses</h2>
          <Link to="/courses" className="text-xs font-semibold text-teal-700 hover:underline">View All Courses</Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeEnrollments.slice(0, 6).map((e: any) => (
            <div key={e.id} className="card p-5 flex flex-col justify-between hover:shadow-elevated transition">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={e.isMandatory ? 'navy' : 'slate'}>{e.isMandatory ? 'Mandatory' : 'Elective'}</Badge>
                  <StatusBadge status={e.status} />
                </div>
                <h3 className="mt-3 text-base font-bold text-navy-900">{e.course.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{formatCategory(e.course.category)} · Due {formatDate(e.dueDate)}</p>
              </div>
              <div className="mt-4 space-y-3">
                <ProgressBar value={e.progressPercent} color={e.status === 'OVERDUE' ? 'bg-red-500' : 'bg-teal-600'} />
                <div className="flex gap-2">
                  <Link to={`/courses/${e.course.id}`} className="btn-primary flex-1 text-xs py-2">
                    Open Course <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {e.course.assessments?.[0] && (
                    <Link to={`/assessments/${e.course.assessments[0].id}`} className="btn-secondary text-xs py-2">Quiz</Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Skill Gap + Certificates + Recent Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" /> AI Skill Gap Insights &amp; Recommendations
            </h3>
            <Link to="/ai-assistant" className="text-xs font-semibold text-teal-700 hover:underline">Open AI Hub</Link>
          </div>
          {skillGaps?.gaps?.length > 0 ? (
            <div className="space-y-2.5">
              {skillGaps.gaps.slice(0, 3).map((g: any) => (
                <Link
                  key={g.courseId}
                  to={`/courses/${g.courseId}`}
                  className="block rounded-xl border border-slate-200 p-3.5 hover:border-teal-400 hover:bg-teal-50/30 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-navy-900">{g.courseCode} — {g.courseTitle}</span>
                    <Badge variant={g.severity === 'HIGH' ? 'red' : g.severity === 'MEDIUM' ? 'amber' : 'blue'}>{g.severity}</Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{g.reason}</p>
                  <p className="text-xs font-medium text-teal-700 mt-1">{g.recommendedAction}</p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No urgent knowledge gaps detected — keep up the great progress!</p>
          )}
        </div>

        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-900">Recent Certificates</h3>
            <Link to="/certificates" className="text-xs font-semibold text-teal-700 hover:underline">View All</Link>
          </div>
          {certificates.length === 0 ? (
            <p className="text-xs text-slate-500">Pass an assessment to earn your first certificate.</p>
          ) : (
            <div className="space-y-2.5">
              {certificates.slice(0, 3).map((cert: any) => (
                <Link key={cert.id} to="/certificates" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-teal-400 transition">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <Award className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-navy-900">{cert.course.title}</p>
                    <p className="text-[11px] text-slate-500">Score: {cert.score}% · {formatDate(cert.issuedAt)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {recentSubmissions.length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Latest Quiz Scores</h4>
              <div className="space-y-1.5">
                {recentSubmissions.slice(0, 3).map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between text-xs">
                    <span className="truncate text-slate-600 pr-2">{s.assessment.course.code}</span>
                    <span className={`font-bold ${s.passed ? 'text-emerald-700' : 'text-red-600'}`}>{s.score}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
