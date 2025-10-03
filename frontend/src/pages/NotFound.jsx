import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="card" style={{ textAlign: 'center' }}>
      <h2>Page not found</h2>
      <p style={{ color: 'var(--color-muted)' }}>The page you are looking for doesn’t exist.</p>
      <Link to="/" className="button" style={{ display: 'inline-block', marginTop: 12 }}>Go home</Link>
    </div>
  );
}

