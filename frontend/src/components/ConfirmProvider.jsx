import React, { createContext, useContext, useMemo, useState } from 'react';

const ConfirmContext = createContext({ confirm: async () => false });

export function ConfirmProvider({ children }) {
  const [state, setState] = useState({ open: false, title: '', message: '', confirmText: 'Confirm', cancelText: 'Cancel', resolve: null });

  const confirm = ({ title = 'Are you sure?', message = '', confirmText = 'Confirm', cancelText = 'Cancel' } = {}) => new Promise((resolve) => {
    setState({ open: true, title, message, confirmText, cancelText, resolve });
  });

  const onClose = () => {
    setState((s) => ({ ...s, open: false }));
  };

  const onConfirm = () => {
    state.resolve?.(true);
    onClose();
  };

  const onCancel = () => {
    state.resolve?.(false);
    onClose();
  };

  const value = useMemo(() => ({ confirm }), []);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {state.open && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ maxWidth: 440, width: '90%', boxShadow: 'var(--shadow-1)' }}>
            <h3 style={{ marginTop: 0 }}>{state.title}</h3>
            <div style={{ color: 'var(--color-muted)', marginTop: 8 }}>{state.message}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="button" type="button" onClick={onCancel} style={{ background: 'transparent', color: 'var(--color-text)', border: '1px solid #2b3759' }}>{state.cancelText}</button>
              <button className="button" type="button" onClick={onConfirm}>{state.confirmText}</button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmContext).confirm;
}

