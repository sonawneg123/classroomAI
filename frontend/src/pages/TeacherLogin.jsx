import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ArrowLeft } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, Spinner } from '../components/UI.jsx';

export default function TeacherLogin() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/teacher/login', form);
      login(data.token, data.user);
      navigate('/teacher/dashboard');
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
          <BookOpen size={22} />
        </div>
        <h2>Teacher sign in</h2>
        <p>Post tasks and review your students' AI-graded work.</p>

        <Alert type="error">{error}</Alert>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="teacher@classtrack.ai"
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

        <p className="input-hint mt-2 text-center">
          Demo credentials: teacher@classtrack.ai / Teacher@123 (after running the seed script)
        </p>
        <p className="auth-switch">Don't have an account? Ask your admin to create one for you.</p>
      </div>
    </div>
  );
}
