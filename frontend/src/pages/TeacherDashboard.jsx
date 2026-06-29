import React, { useEffect, useState, useCallback } from 'react';
import { School, Plus, ArrowLeft, Download, RefreshCw, FileText, Image as ImageIcon, File as FileIcon } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { Alert, Spinner, EmptyState, ScoreStamp, StatusBadge } from '../components/UI.jsx';
import api from '../api/client.js';

const NAV = [{ key: 'classrooms', label: 'My Classrooms', icon: School }];

export default function TeacherDashboard() {
  const [classroom, setClassroom] = useState(null); // selected classroom
  const [task, setTask] = useState(null); // selected task

  return (
    <DashboardLayout navItems={NAV} activeKey="classrooms" onNavigate={() => {}} roleLabel="Signed in as Teacher">
      {!classroom && <ClassroomList onSelect={setClassroom} />}
      {classroom && !task && (
        <ClassroomDetail classroom={classroom} onBack={() => setClassroom(null)} onSelectTask={setTask} />
      )}
      {classroom && task && <TaskDetail classroom={classroom} task={task} onBack={() => setTask(null)} />}
    </DashboardLayout>
  );
}

function ClassroomList({ onSelect }) {
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/teacher/classrooms')
      .then(({ data }) => setClassrooms(data.classrooms))
      .catch((err) => setError(err.response?.data?.message || 'Could not load classrooms.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My Classrooms</h1>
          <p>Pick a classroom to post tasks and review submissions.</p>
        </div>
      </div>
      <Alert type="error">{error}</Alert>
      {loading ? (
        <Spinner label="Loading classrooms…" />
      ) : classrooms.length === 0 ? (
        <EmptyState title="No classrooms assigned yet" subtitle="Ask your admin to create a classroom and assign it to you." />
      ) : (
        <div className="grid grid-2">
          {classrooms.map((c) => (
            <div className="notebook-card" key={c.id} style={{ cursor: 'pointer' }} onClick={() => onSelect(c)}>
              <h3>{c.name}</h3>
              <p style={{ fontSize: 13 }}>{c.subject || 'No subject'}</p>
              <div className="flex gap-2 mt-1">
                <span className="badge badge-neutral">{c.student_count} students</span>
                <span className="badge badge-neutral">{c.task_count} tasks</span>
                <span className="code-chip">{c.class_code}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function ClassroomDetail({ classroom, onBack, onSelectTask }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', maxScore: 100, dueDate: '' });
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get(`/teacher/classrooms/${classroom.id}/tasks`)
      .then(({ data }) => setTasks(data.tasks))
      .catch((err) => setError(err.response?.data?.message || 'Could not load tasks.'))
      .finally(() => setLoading(false));
  }, [classroom.id]);

  useEffect(load, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post(`/teacher/classrooms/${classroom.id}/tasks`, form);
      setForm({ title: '', description: '', maxScore: 100, dueDate: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create task.');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadReport = async () => {
    setDownloading(true);
    try {
      const res = await api.get(`/teacher/classrooms/${classroom.id}/report`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${classroom.name.replace(/\s+/g, '_')}_report.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setError('Could not generate the report. Try again in a moment.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <button className="btn btn-ghost btn-sm mb-2" onClick={onBack} style={{ marginBottom: 16 }}>
        <ArrowLeft size={14} /> All classrooms
      </button>

      <div className="page-header">
        <div>
          <h1>{classroom.name}</h1>
          <p>
            Join code: <span className="code-chip">{classroom.class_code}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary" onClick={downloadReport} disabled={downloading}>
            {downloading ? <Spinner label="Generating…" /> : (<><Download size={16} /> Classroom report</>)}
          </button>
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Plus size={16} /> New task
          </button>
        </div>
      </div>

      <Alert type="error">{error}</Alert>

      {showForm && (
        <div className="overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Post a new task</h2>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="label">Title</label>
                <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Algebra worksheet 4" />
              </div>
              <div className="form-group">
                <label className="label">Instructions for students</label>
                <textarea
                  className="textarea"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="What should they do? This is also given to the AI grader for context."
                />
              </div>
              <div className="grid grid-2">
                <div className="form-group">
                  <label className="label">Max score</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={form.maxScore}
                    onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label className="label">Due date (optional)</label>
                  <input className="input" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
                </div>
              </div>
              <div className="flex gap-2 mt-2">
                <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: 1 }}>
                  {submitting ? <Spinner label="Posting…" /> : 'Post task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading tasks…" />
      ) : tasks.length === 0 ? (
        <EmptyState title="No tasks yet" subtitle="Post your first daily task for this classroom." />
      ) : (
        <div className="grid grid-2">
          {tasks.map((t) => (
            <div className="notebook-card" key={t.id} style={{ cursor: 'pointer' }} onClick={() => onSelectTask(t)}>
              <div className="card-row">
                <h3>{t.title}</h3>
                <span className="badge badge-gold">{t.task_date}</span>
              </div>
              <p style={{ fontSize: 13 }}>{t.description ? t.description.slice(0, 100) : 'No description'}</p>
              <span className="badge badge-neutral">
                {t.submission_count}/{t.student_count} submitted
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function fileIconFor(type) {
  if (type === 'image') return ImageIcon;
  if (type === 'pdf') return FileIcon;
  return FileText;
}

function TaskDetail({ classroom, task, onBack }) {
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [reanalyzing, setReanalyzing] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get(`/teacher/tasks/${task.id}/submissions`)
      .then(({ data }) => setRoster(data.roster))
      .catch((err) => setError(err.response?.data?.message || 'Could not load submissions.'))
      .finally(() => setLoading(false));
  }, [task.id]);

  useEffect(load, [load]);

  const reanalyze = async (submissionId) => {
    setReanalyzing(submissionId);
    try {
      await api.post(`/teacher/submissions/${submissionId}/reanalyze`);
      load();
    } catch (err) {
      setError('Re-analysis failed.');
    } finally {
      setReanalyzing(null);
    }
  };

  return (
    <>
      <button className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom: 16 }}>
        <ArrowLeft size={14} /> Back to {classroom.name}
      </button>

      <div className="page-header">
        <div>
          <h1>{task.title}</h1>
          <p>{task.description || 'No additional instructions.'}</p>
        </div>
        <span className="badge badge-neutral">Max score: {task.max_score}</span>
      </div>

      <Alert type="error">{error}</Alert>

      {loading ? (
        <Spinner label="Loading submissions…" />
      ) : (
        <div className="roster">
          {roster.map(({ student, submission }) => (
            <div className="roster-row" key={student.id}>
              <ScoreStamp score={submission?.ai_score} maxScore={task.max_score} size="sm" />
              <span className="name">{student.name}</span>
              <span className="summary">{submission?.ai_summary || ''}</span>
              <StatusBadge status={submission?.status || 'pending'} />
              {submission && (
                <button className="btn btn-ghost btn-sm" onClick={() => setSelected(submission)}>
                  View
                </button>
              )}
              {submission?.status === 'failed' && (
                <button className="btn btn-secondary btn-sm" onClick={() => reanalyze(submission.id)} disabled={reanalyzing === submission.id}>
                  <RefreshCw size={14} /> Retry
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {selected && <SubmissionModal submission={selected} maxScore={task.max_score} onClose={() => setSelected(null)} />}
    </>
  );
}

function SubmissionModal({ submission, maxScore, onClose }) {
  const Icon = fileIconFor(submission.file_type);
  let strengths = [];
  let improvements = [];
  try {
    strengths = JSON.parse(submission.ai_strengths || '[]');
  } catch {}
  try {
    improvements = JSON.parse(submission.ai_improvements || '[]');
  } catch {}

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="flex items-center gap-2">
            <Icon size={20} />
            <h2 style={{ margin: 0 }}>{submission.original_filename || 'Typed submission'}</h2>
          </div>
          <ScoreStamp score={submission.ai_score} maxScore={maxScore} />
        </div>

        <StatusBadge status={submission.status} />

        {submission.ai_summary && (
          <>
            <h3 className="mt-2">Summary</h3>
            <p>{submission.ai_summary}</p>
          </>
        )}

        {strengths.length > 0 && (
          <>
            <h3 style={{ color: 'var(--green)' }}>Strengths</h3>
            <ul>
              {strengths.map((s, i) => (
                <li key={i} style={{ marginBottom: 6 }}>
                  {s}
                </li>
              ))}
            </ul>
          </>
        )}

        {improvements.length > 0 && (
          <>
            <h3 style={{ color: 'var(--red)' }}>Needs improvement</h3>
            <ul>
              {improvements.map((s, i) => (
                <li key={i} style={{ marginBottom: 6 }}>
                  {s}
                </li>
              ))}
            </ul>
          </>
        )}

        {submission.extracted_text && (
          <>
            <h3 className="mt-2">Transcribed / extracted text</h3>
            <p style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, background: 'var(--white)', padding: 12, borderRadius: 8, border: '1px solid var(--line)' }}>
              {submission.extracted_text}
            </p>
          </>
        )}

        <button className="btn btn-ghost btn-block mt-2" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
