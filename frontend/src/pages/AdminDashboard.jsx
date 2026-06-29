import React, { useEffect, useState, useCallback } from 'react';
import { LayoutDashboard, Users, School, Plus, Copy, Check, Power } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { Alert, Spinner, EmptyState } from '../components/UI.jsx';
import api from '../api/client.js';

const NAV = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'teachers', label: 'Teachers', icon: Users },
  { key: 'classrooms', label: 'Classrooms', icon: School },
];

export default function AdminDashboard() {
  const [active, setActive] = useState('overview');

  return (
    <DashboardLayout navItems={NAV} activeKey={active} onNavigate={setActive} roleLabel="Signed in as Admin">
      {active === 'overview' && <Overview />}
      {active === 'teachers' && <TeachersSection />}
      {active === 'classrooms' && <ClassroomsSection />}
    </DashboardLayout>
  );
}

function Overview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/stats')
      .then(({ data }) => setStats(data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load stats.'));
  }, []);

  const cards = stats
    ? [
        { label: 'Teachers', value: stats.teacherCount },
        { label: 'Classrooms', value: stats.classroomCount },
        { label: 'Students', value: stats.studentCount },
        { label: 'Tasks posted', value: stats.taskCount },
        { label: 'Submissions', value: stats.submissionCount },
        { label: 'Avg AI score', value: stats.avgScore ?? '—' },
      ]
    : [];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Welcome back</h1>
          <p>A snapshot of everything happening across ClassTrack AI.</p>
        </div>
      </div>
      <Alert type="error">{error}</Alert>
      {!stats && !error && <Spinner label="Loading stats…" />}
      <div className="grid grid-3">
        {cards.map((c) => (
          <div key={c.label} className="notebook-card">
            <p className="text-faint" style={{ fontSize: 13, marginBottom: 6 }}>
              {c.label}
            </p>
            <h2 style={{ fontSize: 32 }}>{c.value}</h2>
          </div>
        ))}
      </div>
    </>
  );
}

function TeachersSection() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get('/admin/teachers')
      .then(({ data }) => setTeachers(data.teachers))
      .catch((err) => setError(err.response?.data?.message || 'Could not load teachers.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await api.post('/admin/teachers', form);
      setSuccess(`Teacher "${form.name}" created.`);
      setForm({ name: '', email: '', password: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create teacher.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (id) => {
    try {
      await api.patch(`/admin/teachers/${id}/toggle-active`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update teacher.');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Teachers</h1>
          <p>Create accounts for teachers who'll run classrooms.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={16} /> New teacher
        </button>
      </div>

      <Alert type="error">{error}</Alert>
      <Alert type="success">{success}</Alert>

      {showForm && (
        <div className="overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create teacher account</h2>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="label">Full name</label>
                <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="label">Email</label>
                <input
                  className="input"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="label">Temporary password</label>
                <input
                  className="input"
                  type="text"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Share this with the teacher"
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: 1 }}>
                  {submitting ? <Spinner label="Creating…" /> : 'Create teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading teachers…" />
      ) : teachers.length === 0 ? (
        <EmptyState title="No teachers yet" subtitle="Create the first teacher account to get started." />
      ) : (
        <div className="roster">
          {teachers.map((t) => (
            <div className="roster-row" key={t.id}>
              <span className="name">{t.name}</span>
              <span className="summary">{t.email}</span>
              <span className="badge badge-neutral">{t.classroom_count} classroom(s)</span>
              <span className={`badge ${t.is_active ? 'badge-green' : 'badge-red'}`}>{t.is_active ? 'Active' : 'Disabled'}</span>
              <button className="icon-btn" title="Toggle active" onClick={() => toggleActive(t.id)}>
                <Power size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function ClassroomsSection() {
  const [classrooms, setClassrooms] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', subject: '', section: '', teacherId: '' });
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([api.get('/admin/classrooms'), api.get('/admin/teachers')])
      .then(([c, t]) => {
        setClassrooms(c.data.classrooms);
        setTeachers(t.data.teachers);
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load classrooms.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/admin/classrooms', form);
      setSuccess(`Classroom created! Share code ${data.classroom.classCode} with students.`);
      setForm({ name: '', subject: '', section: '', teacherId: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create classroom.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = (code, id) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Classrooms</h1>
          <p>Create a classroom and hand its join code to students.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(true)} disabled={teachers.length === 0}>
          <Plus size={16} /> New classroom
        </button>
      </div>

      <Alert type="error">{error}</Alert>
      <Alert type="success">{success}</Alert>
      {teachers.length === 0 && !loading && (
        <Alert type="info">Create at least one teacher before setting up a classroom.</Alert>
      )}

      {showForm && (
        <div className="overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create classroom</h2>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="label">Classroom name</label>
                <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Grade 8 - Mathematics" />
              </div>
              <div className="form-group">
                <label className="label">Subject</label>
                <input className="input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" />
              </div>
              <div className="form-group">
                <label className="label">Section (optional)</label>
                <input className="input" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} placeholder="e.g. A" />
              </div>
              <div className="form-group">
                <label className="label">Assign teacher</label>
                <select className="select" required value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                  <option value="">Select a teacher…</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 mt-2">
                <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: 1 }}>
                  {submitting ? <Spinner label="Creating…" /> : 'Create classroom'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading classrooms…" />
      ) : classrooms.length === 0 ? (
        <EmptyState title="No classrooms yet" subtitle="Create one and share the join code with your students." />
      ) : (
        <div className="grid grid-2">
          {classrooms.map((c) => (
            <div className="notebook-card" key={c.id}>
              <div className="card-row">
                <div>
                  <h3>{c.name}</h3>
                  <p style={{ fontSize: 13 }}>
                    {c.subject || 'No subject'} {c.section ? `• Section ${c.section}` : ''}
                  </p>
                </div>
              </div>
              <p className="text-soft" style={{ fontSize: 13 }}>
                Teacher: <strong>{c.teacher_name}</strong> • {c.student_count} student(s)
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="code-chip">{c.class_code}</span>
                <button className="icon-btn" onClick={() => copyCode(c.class_code, c.id)} title="Copy code">
                  {copiedId === c.id ? <Check size={16} color="var(--green)" /> : <Copy size={16} />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
