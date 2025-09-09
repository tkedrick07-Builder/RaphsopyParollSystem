import React from 'react';

export default function Pagination({ page, totalPages, onPageChange }) {
  const prev = () => onPageChange(Math.max(1, page - 1));
  const next = () => onPageChange(Math.min(totalPages, page + 1));

  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <button className="button" type="button" onClick={prev} disabled={page <= 1}>Prev</button>
      <div style={{ opacity: 0.8 }}>Page {page} of {totalPages}</div>
      <button className="button" type="button" onClick={next} disabled={page >= totalPages}>Next</button>
    </div>
  );
}

