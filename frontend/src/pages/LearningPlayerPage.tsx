import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileText, Video, BookOpen, ChevronRight, ChevronLeft, ClipboardList, Sparkles } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Badge, LoadingSkeleton, ProgressBar } from '../components/ui';

export const LearningPlayerPage: React.FC = () => {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [payload, setPayload] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!courseId) return;
    try {
      const { data } = await api.get(`/courses/${courseId}`);
      setPayload(data);
    } catch (err) {
      showToast('error', 'Could not load lesson', getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [courseId, lessonId]);

  if (loading || !payload) return <LoadingSkeleton />;

  const { course, completedLessonIds } = payload;
  const allLessons: any[] = course.modules.flatMap((m: any) =>
    m.lessons.map((l: any) => ({ ...l, moduleTitle: m.title }))
  );
  const currentIdx = Math.max(0, allLessons.findIndex((l) => l.id === lessonId));
  const lesson = allLessons[currentIdx];
  const prevLesson = allLessons[currentIdx - 1];
  const nextLesson = allLessons[currentIdx + 1];
  const isCompleted = lesson && completedLessonIds.includes(lesson.id);
  const percent = allLessons.length > 0 ? Math.round((completedLessonIds.length / allLessons.length) * 100) : 0;
  const assessmentId = course.assessments?.[0]?.id;

  const markComplete = async () => {
    if (!lesson) return;
    setSaving(true);
    try {
      const { data } = await api.post(`/progress/lessons/${lesson.id}`, { completed: !isCompleted });
      showToast('success', !isCompleted ? 'Lesson Marked Complete' : 'Lesson Marked Incomplete', `Course progress: ${data.progressPercent}%`);
      await load();
      if (!isCompleted && nextLesson) {
        navigate(`/learn/${courseId}/${nextLesson.id}`);
      }
    } catch (err) {
      showToast('error', 'Could not update progress', getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={`/courses/${courseId}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {course.code}
        </Link>
        <div className="w-56">
          <ProgressBar value={percent} color="bg-teal-600" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sidebar Lesson Navigation */}
        <div className="card p-4 lg:col-span-4 max-h-[75vh] overflow-y-auto space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">{course.code}</p>
            <h2 className="text-sm font-bold text-navy-900 mt-0.5">{course.title}</h2>
          </div>

          {course.modules.map((m: any) => (
            <div key={m.id}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">{m.title}</p>
              <div className="space-y-1">
                {m.lessons.map((l: any) => {
                  const done = completedLessonIds.includes(l.id);
                  const active = l.id === lesson?.id;
                  return (
                    <Link
                      key={l.id}
                      to={`/learn/${courseId}/${l.id}`}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                        active ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className={`h-4 w-4 shrink-0 ${active ? 'text-teal-300' : 'text-emerald-600'}`} />
                      ) : l.contentType === 'VIDEO' ? (
                        <Video className="h-4 w-4 shrink-0 opacity-70" />
                      ) : l.contentType === 'PDF' ? (
                        <FileText className="h-4 w-4 shrink-0 opacity-70" />
                      ) : (
                        <BookOpen className="h-4 w-4 shrink-0 opacity-70" />
                      )}
                      <span className="truncate flex-1">{l.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {assessmentId && (
            <Link to={`/assessments/${assessmentId}`} className="btn-teal w-full text-xs mt-2">
              <ClipboardList className="h-4 w-4" /> Proceed to Assessment
            </Link>
          )}
        </div>

        {/* Main Lesson Viewer */}
        <div className="card p-6 sm:p-8 lg:col-span-8 flex flex-col justify-between min-h-[62vh]">
          {lesson ? (
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
                <div className="flex items-center gap-2">
                  <Badge variant="navy">{lesson.contentType}</Badge>
                  <span className="text-xs text-slate-500">{lesson.moduleTitle} · {lesson.durationMinutes} min</span>
                </div>
                {isCompleted && <Badge variant="green"><CheckCircle2 className="h-3 w-3" /> Completed</Badge>}
              </div>

              <h1 className="text-2xl font-bold text-navy-900">{lesson.title}</h1>

              {/* Material Preview Area */}
              {lesson.resourceUrl && (
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 overflow-hidden">
                  {lesson.resourceUrl.endsWith('.svg') || lesson.resourceUrl.match(/\.(png|jpg|jpeg)$/i) ? (
                    <img src={lesson.resourceUrl} alt={lesson.title} className="w-full rounded-lg border border-slate-200" />
                  ) : lesson.resourceUrl.endsWith('.mp4') || lesson.resourceUrl.endsWith('.webm') ? (
                    <video controls src={lesson.resourceUrl} className="w-full rounded-lg max-h-[380px]" />
                  ) : (
                    <iframe src={lesson.resourceUrl} title={lesson.title} className="w-full h-96 rounded-lg bg-white" />
                  )}
                </div>
              )}

              {lesson.contentType === 'VIDEO' && !lesson.resourceUrl && (
                <div className="mt-5 rounded-xl bg-gradient-to-br from-navy-900 to-navy-800 p-8 text-center text-white">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30">
                    <Video className="h-7 w-7" />
                  </div>
                  <p className="mt-3 text-sm font-semibold">Narrated Training Module (Demo Transcript Below)</p>
                  <p className="mt-1 text-xs text-slate-300">Estimated runtime: {lesson.durationMinutes} minutes</p>
                </div>
              )}

              {/* Lesson Rich Text Body */}
              <div className="mt-6 space-y-3 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                {lesson.contentBody}
              </div>

              <div className="mt-6 rounded-xl bg-teal-50 border border-teal-200 p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-xs text-teal-900">
                  <Sparkles className="h-4 w-4 text-teal-600 shrink-0" />
                  <span>Have a question about this lesson? Ask the grounded AI Learning Assistant.</span>
                </div>
                <Link to="/ai-assistant" className="btn-secondary text-xs py-1.5 px-3 shrink-0">Ask AI</Link>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Select a lesson from the sidebar to begin.</p>
          )}

          {/* Footer Navigation Controls */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            {prevLesson ? (
              <Link to={`/learn/${courseId}/${prevLesson.id}`} className="btn-secondary text-xs">
                <ChevronLeft className="h-4 w-4" /> Previous
              </Link>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button onClick={markComplete} disabled={saving} className={isCompleted ? 'btn-secondary text-xs' : 'btn-teal text-xs'}>
                <CheckCircle2 className="h-4 w-4" />
                {isCompleted ? 'Completed' : 'Mark Complete & Continue'}
              </button>
              {nextLesson && (
                <Link to={`/learn/${courseId}/${nextLesson.id}`} className="btn-primary text-xs">
                  Next <ChevronRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
