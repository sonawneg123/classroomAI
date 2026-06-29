import React from 'react';

export function ScoreStamp({ score, maxScore = 100, size = 'normal' }) {
  if (score === null || score === undefined) {
    return (
      <div className={`stamp stamp-neutral ${size === 'sm' ? 'stamp-sm' : ''}`}>
        <span>—</span>
      </div>
    );
  }
  const pct = maxScore ? (score / maxScore) * 100 : 0;
  const tone = pct >= 75 ? 'green' : pct >= 50 ? 'amber' : 'red';
  return (
    <div className={`stamp stamp-${tone} ${size === 'sm' ? 'stamp-sm' : ''}`} title={`${score}/${maxScore}`}>
      <span>
        {Math.round(score)}/{maxScore}
      </span>
    </div>
  );
}

export function StatusBadge({ status }) {
  const map = {
    submitted: { label: 'Submitted', cls: 'badge-amber' },
    analyzing: { label: 'AI reviewing…', cls: 'badge-amber' },
    analyzed: { label: 'Graded', cls: 'badge-green' },
    failed: { label: 'Analysis failed', cls: 'badge-red' },
    pending: { label: 'Not submitted', cls: 'badge-neutral' },
  };
  const conf = map[status] || map.pending;
  return <span className={`badge ${conf.cls}`}>{conf.label}</span>;
}

export function Alert({ type = 'info', children }) {
  if (!children) return null;
  return <div className={`alert alert-${type}`}>{children}</div>;
}

export function Spinner({ label }) {
  return (
    <span className="flex items-center gap-1">
      <span className="spinner" />
      {label}
    </span>
  );
}

export function EmptyState({ title, subtitle, action }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {subtitle && <p>{subtitle}</p>}
      {action}
    </div>
  );
}
