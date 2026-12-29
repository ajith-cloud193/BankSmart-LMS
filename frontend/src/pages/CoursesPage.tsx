import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Search, Plus, Clock, CheckCircle2, ShieldAlert, ArrowRight } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Badge,
  EmptyState,
  LoadingSkeleton,
  Modal,
  PageHeader,
  ProgressBar,
  StatusBadge,
} from '../components/ui';
import { CATEGORY_LABELS, formatCategory } from '../types';

export const CoursesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [mandatoryFilter, setMandatoryFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    category: 'KYC_AWARENESS',
    isMandatory: true,
    durationMinutes: 60,
    passScore: 75,
    difficulty: 'Intermediate',
  });

  const canManage =
    user &&
    ['SUPER_ADMIN', 'BANK_ADMIN', 'TRAINER'].includes(user.role);

  const loadCourses = () => {
    setLoading(true);

    const params: any = {};

    if (category) params.category = category;
    if (mandatoryFilter) params.mandatory = mandatoryFilter;

    api
      .get('/courses', { params })
      .then((res) => setCourses(res.data.courses || []))
      .catch((err) =>
        showToast(
          'error',
          'Could not load courses',
          getApiError(err)
        )
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(loadCourses, 200);
    return () => clearTimeout(t);
  }, [category, mandatoryFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      await api.post('/courses', {
        ...form,
        durationMinutes: Number(form.durationMinutes),
        passScore: Number(form.passScore),
      });

      showToast(
        'success',
        'Course Created',
        `${form.code.toUpperCase()} has been published to the catalog.`
      );

      setCreateOpen(false);

      setForm({
        code: '',
        title: '',
        description: '',
        category: 'KYC_AWARENESS',
        isMandatory: true,
        durationMinutes: 60,
        passScore: 75,
        difficulty: 'Intermediate',
      });

      loadCourses();
    } catch (err) {
      showToast(
        'error',
        'Failed to Create Course',
        getApiError(err)
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelfEnroll = async (
    courseId: string,
    title: string
  ) => {
    try {
      await api.post('/enrollments/self-enroll', { courseId });

      showToast(
        'success',
        'Enrolled Successfully',
        `You are now enrolled in ${title}.`
      );

      loadCourses();
    } catch (err) {
      showToast(
        'error',
        'Enrollment Failed',
        getApiError(err)
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Banking Learning Catalog"
        subtitle="Explore all 8 core banking operations, KYC/AML compliance, cybersecurity, and customer service modules."
        actions={
          canManage && (
            <button
              onClick={() => setCreateOpen(true)}
              className="btn-teal"
            >
              <Plus className="h-4 w-4" />
              Create Course
            </button>
          )
        }
      />

      {/* Category and Type Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="input-field flex-1"
        >
          <option value="">All 8 Categories</option>
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <select
          value={mandatoryFilter}
          onChange={(e) => setMandatoryFilter(e.target.value)}
          className="input-field sm:w-56"
        >
          <option value="">All Types</option>
          <option value="true">Mandatory Only</option>
          <option value="false">Elective Only</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses match your filters"
          description="Try clearing the filters or selecting a different banking category."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((c) => {
            const enrollment = c.myEnrollment;

            return (
              <div
                key={c.id}
                className="card overflow-hidden flex flex-col hover:shadow-elevated transition group"
              >
                <div
                  className="h-2.5 w-full"
                  style={{
                    backgroundColor: c.thumbnailColor || '#1a315d',
                  }}
                />

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Badge variant={c.isMandatory ? 'red' : 'slate'}>
                      {c.isMandatory ? (
                        <>
                          <ShieldAlert className="h-3 w-3" />
                          Mandatory
                        </>
                      ) : (
                        'Elective'
                      )}
                    </Badge>

                    <span className="text-[11px] font-bold tracking-wide text-slate-400">
                      {c.code}
                    </span>
                  </div>

                  <Link
                    to={`/courses/${c.id}`}
                    className="mt-3 text-base font-bold text-navy-900 group-hover:text-teal-700 transition leading-snug"
                  >
                    {c.title}
                  </Link>

                  <p className="mt-1 text-xs font-medium text-teal-700">
                    {formatCategory(c.category)}
                  </p>

                  <p className="mt-2 text-xs text-slate-600 line-clamp-2 flex-1">
                    {c.description}
                  </p>

                  <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {c.durationMinutes} min
                    </span>

                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pass {c.passScore}%
                    </span>

                    <span>{c.lessonCount} lessons</span>
                  </div>

                  {user?.role === 'EMPLOYEE' && enrollment && (
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <StatusBadge status={enrollment.status} />
                        <span className="text-slate-500">
                          {enrollment.progressPercent}% complete
                        </span>
                      </div>

                      <ProgressBar
                        value={enrollment.progressPercent}
                        showLabel={false}
                      />
                    </div>
                  )}

                  {user?.role !== 'EMPLOYEE' && (
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {c._count?.enrollments ?? 0} enrolled
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                  )}

                  <div className="mt-4 flex gap-2">
                    <Link
                      to={`/courses/${c.id}`}
                      className="btn-primary flex-1 text-xs py-2"
                    >
                      {user?.role === 'EMPLOYEE'
                        ? 'Open Course'
                        : 'Manage Course'}

                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    {user?.role === 'EMPLOYEE' && !enrollment && (
                      <button
                        onClick={() =>
                          handleSelfEnroll(c.id, c.title)
                        }
                        className="btn-teal text-xs py-2 px-3"
                      >
                        Enroll
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Banking Course"
        subtitle="An assessment shell will be initialized automatically"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Course Code
              </label>

              <input
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value })
                }
                placeholder="e.g. AML-ADV-401"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Category
              </label>

              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value })
                }
                className="input-field"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Course Title
            </label>

            <input
              value={form.title}
              onChange={(e) =>
                setForm({ ...form, title: e.target.value })
              }
              placeholder="Advanced Transaction Monitoring"
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Description
            </label>

            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Duration (min)
              </label>

              <input
                type="number"
                min={10}
                value={form.durationMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    durationMinutes: Number(e.target.value),
                  })
                }
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Pass Score (%)
              </label>

              <input
                type="number"
                min={50}
                max={100}
                value={form.passScore}
                onChange={(e) =>
                  setForm({
                    ...form,
                    passScore: Number(e.target.value),
                  })
                }
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Difficulty
              </label>

              <select
                value={form.difficulty}
                onChange={(e) =>
                  setForm({ ...form, difficulty: e.target.value })
                }
                className="input-field"
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isMandatory}
              onChange={(e) =>
                setForm({
                  ...form,
                  isMandatory: e.target.checked,
                })
              }
              className="rounded text-teal-600"
            />
            Mark as mandatory compliance training
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="btn-teal"
            >
              {submitting ? 'Creating...' : 'Create & Publish'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};