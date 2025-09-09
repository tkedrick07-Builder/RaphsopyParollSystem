import React from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import LoginPage from './pages/Login';
import TwoFactorPage from './pages/TwoFactor';
import ProfilePage from './pages/Profile';
import DashboardPage from './pages/Dashboard';
import Layout from './components/Layout';
import EmployeesList from './features/employees/EmployeesList';
import EmployeeDetail from './features/employees/EmployeeDetail';

function ProtectedRoute({ children }) {
  const accessToken = localStorage.getItem('accessToken');
  if (!accessToken) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <div>
      <nav className="navbar">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ fontWeight: 600 }}>Rapsody Payroll</span>
          <Link to="/">Dashboard</Link>
          <Link to="/profile">Profile</Link>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <Link to="/login">Login</Link>
        </div>
      </nav>
      <Layout>
        <Routes>
          <Route path="/" element={(
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          )} />
          <Route path="/profile" element={(
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          )} />
          <Route path="/employees" element={(
            <ProtectedRoute>
              <EmployeesList />
            </ProtectedRoute>
          )} />
          <Route path="/employees/:id" element={(
            <ProtectedRoute>
              <EmployeeDetail />
            </ProtectedRoute>
          )} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/2fa" element={<TwoFactorPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </div>
  );
}

