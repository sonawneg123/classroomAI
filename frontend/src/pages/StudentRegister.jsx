import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, ArrowLeft } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, Spinner } from '../components/UI.jsx';

export default function StudentRegister() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ classCode: '', name: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/student/register', {
        classCode: form.classCode,
        name: form.name,
        password: form.password,
      });
      login(data.token, data.user);
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <a href="/" className="back-link" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
          <ArrowLeft size={14} /> Back
        </a>
        <div className="auth-icon">
          <GraduationCap size={22} />
        </div>
        <h2>Create your student account</h2>
        <p>Ask your teacher for the classroom code, then set your own password.</p>

        <Alert type="error">{error}</Alert>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="label">Classroom code</label>
            <input
              className="input text-mono"
              required
              value={form.classCode}
              onChange={(e) => setForm({ ...form, classCode: e.target.value.toUpperCase() })}
              placeholder="e.g. DEMO1234"
              maxLength={12}
            />
          </div>
          <div className="form-group">
            <label className="label">Your full name</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Riya Patel"
            />
          </div>
          <div className="form-group">
            <label className="label">Create a password</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="At least 6 characters"
            />
          </div>
          <div className="form-group">
            <label className="label">Confirm password</label>
            <input
              className="input"
              type="password"
              required
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
              placeholder="Re-type your password"
            />
          </div>
          <button className="btn btn-primary btn-block" disabled={loading} type="submit">
            {loading ? <Spinner label="Creating account…" /> : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          Already registered?{' '}
          <a href="/student/login" onClick={(e) => { e.preventDefault(); navigate('/student/login'); }}>
            Sign in instead
          </a>
        </p>
      </div>
    </div>
  );
}
