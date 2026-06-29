import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardList, Download, UploadCloud, RefreshCw } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { Alert, Spinner, EmptyState, ScoreStamp, StatusBadge } from '../components/UI.jsx';
import FileDropzone from '../components/FileDropzone.jsx';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const NAV = [{ key: 'tasks', label: 'My Tasks', icon: ClipboardList }];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get('/student/tasks')
      .then(({ data }) => setTasks(data.tasks))
      .catch((err) => setError(err.response?.data?.message || 'Could not load tasks.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  // Poll while something is still being graded, so status updates without a manual refresh.
  useEffect(() => {
    const hasPending = tasks.some((t) => t.submission_status === 'analyzing' || t.submission_status === 'submitted');
    if (!hasPending) return;
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [tasks, load]);

  const downloadReport = async () => {
    setDownloading(true);
    try {
      const res = await api.get('/student/report', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'my_progress_report.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setError('Could not generate your report right now.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <DashboardLayout navItems={NAV} activeKey="tasks" onNavigate={() => {}} roleLabel="Signed in as Student">
      <div className="page-header">
        <div>
          <h1>{user?.classroomName}</h1>
          <p>Submit your work below — AI feedback usually arrives within a few seconds.</p>
        </div>
        <button className="btn btn-secondary" onClick={downloadReport} disabled={downloading}>
          {downloading ? <Spinner label="Generating…" /> : (<><Download size={16} /> My progress report</>)}
        </button>
      </div>

      <Alert type="error">{error}</Alert>

      {loading ? (
        <Spinner label="Loading tasks…" />
      ) : tasks.length === 0 ? (
        <EmptyState title="No tasks yet" subtitle="Your teacher hasn't posted anything yet — check back soon." />
      ) : (
        <div className="grid grid-2">
          {tasks.map((t) => (
            <div className="notebook-card" key={t.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedTask(t)}>
              <div className="card-row">
                <h3>{t.title}</h3>
                <ScoreStamp score={t.ai_score} maxScore={t.max_score} size="sm" />
              </div>
              <p style={{ fontSize: 13 }}>{t.description ? t.description.slice(0, 110) : 'No description'}</p>
              <div className="flex gap-2">
                <StatusBadge status={t.submission_status || 'pending'} />
                {t.due_date && <span className="badge badge-neutral">Due {t.due_date}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedTask && (
        <TaskModal task={selectedTask} onClose={() => setSelectedTask(null)} onSubmitted={load} />
      )}
    </DashboardLayout>
  );
}

function TaskModal({ task, onClose, onSubmitted }) {
  const [file, setFile] = useState(null);
  const [typedText, setTypedText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [mode, setMode] = useState('view'); // 'view' | 'submit'

  const hasSubmission = task.submission_id != null;

  useEffect(() => {
    if (!hasSubmission) {
      setMode('submit');
      setLoadingDetail(false);
      return;
    }
    api
      .get('/student/submissions')
      .then(({ data }) => {
        const sub = data.submissions.find((s) => s.id === task.submission_id);
        setDetail(sub || null);
      })
      .finally(() => setLoadingDetail(false));
  }, [task.submission_id, hasSubmission]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!file && !typedText.trim()) {
      setError('Upload a file or type your answer first.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      if (file) formData.append('file', file);
      if (typedText.trim()) formData.append('typedText', typedText.trim());
      await api.post(`/student/tasks/${task.id}/submit`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  let strengths = [];
  let improvements = [];
  if (detail) {
    try {
      strengths = JSON.parse(detail.ai_strengths || '[]');
    } catch {}
    try {
      improvements = JSON.parse(detail.ai_improvements || '[]');
    } catch {}
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ margin: 0 }}>{task.title}</h2>
        </div>
        <p>{task.description}</p>

        {loadingDetail ? (
          <Spinner label="Loading…" />
        ) : mode === 'view' && detail ? (
          <>
            <div className="flex items-center gap-2 mt-1">
              <ScoreStamp score={detail.ai_score} maxScore={task.max_score} />
              <StatusBadge status={detail.status} />
            </div>

            {detail.status === 'analyzing' && (
              <Alert type="info">AI is reviewing your submission — this page updates automatically.</Alert>
            )}
            {detail.status === 'failed' && (
              <Alert type="error">We couldn't analyze this submission. Try resubmitting.</Alert>
            )}

            {detail.ai_summary && (
              <>
                <h3 className="mt-2">Summary</h3>
                <p>{detail.ai_summary}</p>
              </>
            )}
            {strengths.length > 0 && (
              <>
                <h3 style={{ color: 'var(--green)' }}>What you did well</h3>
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
                <h3 style={{ color: 'var(--red)' }}>How to improve</h3>
                <ul>
                  {improvements.map((s, i) => (
                    <li key={i} style={{ marginBottom: 6 }}>
                      {s}
                    </li>
                  ))}
                </ul>
              </>
            )}

            <button className="btn btn-secondary btn-block mt-2" onClick={() => setMode('submit')}>
              <RefreshCw size={15} /> Resubmit this task
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <Alert type="error">{error}</Alert>
            <div className="form-group">
              <label className="label">Upload your work</label>
              <FileDropzone file={file} onChange={setFile} />
            </div>
            <div className="form-group">
              <label className="label">Or type your answer</label>
              <textarea
                className="textarea"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="You can type instead of (or in addition to) uploading a file."
              />
            </div>
            <div className="flex gap-2">
              {hasSubmission && (
                <button type="button" className="btn btn-ghost" onClick={() => setMode('view')}>
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: 1 }}>
                {submitting ? <Spinner label="Submitting…" /> : (<><UploadCloud size={16} /> Submit task</>)}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
