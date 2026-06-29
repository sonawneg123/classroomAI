import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, ArrowLeft } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, Spinner } from '../components/UI.jsx';

export default function StudentLogin() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ classCode: '', name: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/student/login', form);
      login(data.token, data.user);
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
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
        <h2>Student sign in</h2>
        <p>Use the classroom code your teacher shared with you.</p>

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
            <label className="label">Your name</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="As you registered"
            />
          </div>
          <div className="form-group">
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
            />
          </div>
          <button className="btn btn-primary btn-block" disabled={loading} type="submit">
            {loading ? <Spinner label="Signing in…" /> : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          New here?{' '}
          <a href="/student/register" onClick={(e) => { e.preventDefault(); navigate('/student/register'); }}>
            Register with your classroom code
          </a>
        </p>
      </div>
    </div>
  );
}
