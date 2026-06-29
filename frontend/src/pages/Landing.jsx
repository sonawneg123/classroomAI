import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, GraduationCap, BookOpen, ArrowRight, Sparkles } from 'lucide-react';

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="eyebrow">
          <Sparkles size={13} style={{ display: 'inline', marginRight: 6, verticalAlign: -2 }} />
          Classroom tasks, graded by AI
        </div>
        <h1>Post a task. Get a photo back. Know exactly where to improve.</h1>
        <p>
          ClassTrack AI lets teachers assign daily classroom tasks, lets students submit handwritten
          photos, PDFs or typed answers, and uses AI to grade every submission with clear,
          specific feedback — turned into a tidy PDF report for both sides.
        </p>
      </section>

      <section className="landing-panel">
        <h2 style={{ marginBottom: 4 }}>Sign in to continue</h2>
        <p style={{ marginBottom: 18 }}>Choose how you'd like to use ClassTrack AI.</p>

        <div className="role-card" onClick={() => navigate('/teacher/login')}>
          <div className="icon-wrap">
            <BookOpen size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <h3>Teacher</h3>
            <p>Post tasks, review AI-graded submissions, download classroom reports.</p>
          </div>
          <ArrowRight size={18} style={{ color: 'var(--ink-faint)' }} />
        </div>

        <div className="role-card" onClick={() => navigate('/student/login')}>
          <div className="icon-wrap">
            <GraduationCap size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <h3>Student</h3>
            <p>Submit your work and see exactly what to improve next.</p>
          </div>
          <ArrowRight size={18} style={{ color: 'var(--ink-faint)' }} />
        </div>

        <div className="role-card" onClick={() => navigate('/admin/login')}>
          <div className="icon-wrap">
            <ShieldCheck size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <h3>Admin</h3>
            <p>Create teacher accounts and set up classrooms with join codes.</p>
          </div>
          <ArrowRight size={18} style={{ color: 'var(--ink-faint)' }} />
        </div>

        <p style={{ marginTop: 8, fontSize: 13.5 }}>
          New student?{' '}
          <a href="/student/register" onClick={(e) => { e.preventDefault(); navigate('/student/register'); }}>
            Register with your classroom code
          </a>
        </p>
      </section>
    </div>
  );
}
