import React from 'react';
import { toast } from 'react-toastify';

const base = {
  position: 'bottom-right',
  closeOnClick: true,
  pauseOnFocusLoss: false,
};

export const notify = {
  success: (message, opts = {}) => toast.success(message, { ...base, ...opts }),
  error: (message, opts = {}) => toast.error(message, { ...base, ...opts }),
  warn: (message, opts = {}) => toast.warn(message, { ...base, ...opts }),
  info: (message, opts = {}) => toast.info(message, { ...base, ...opts }),
  // Undo-capable toast: shows an Undo button and resolves a promise when clicked
  undo: (message, onUndo, opts = {}) => {
    return new Promise((resolve) => {
      const id = toast.info(
        ({ closeToast }) => (
          // eslint-disable-next-line react/jsx-no-comment-textnodes
          // A minimal inline action. In larger apps, a dedicated component is cleaner.
          // We avoid importing React here by using a simple string fallback for non-React toasts
          // but react-toastify supports a function child that returns JSX.
          // Consumers can ignore the returned promise if they don't need to await.
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 12 } },
            React.createElement('span', null, message),
            React.createElement('button', {
              className: 'button',
              onClick: async () => { try { await onUndo?.(); } finally { closeToast?.(); resolve(true); } },
              style: { padding: '6px 10px' }
            }, 'Undo')
          )
        ),
        { ...base, autoClose: 6000, ...opts }
      );
      // If it closes without undo, resolve false
      setTimeout(() => resolve(false), (opts.autoClose ?? 6000) + 100);
      return id;
    });
  },
};

