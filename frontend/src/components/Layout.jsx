import React from 'react';

import Sidebar from './Sidebar';

export default function Layout({ children }) {
  return (
    <div>
      <div style={{ display: 'flex', minHeight: 'calc(100vh - 64px)' }}>
        <Sidebar />
        <main className="container" style={{ flex: 1 }}>
          {children}
        </main>
      </div>
    </div>
  );
}

