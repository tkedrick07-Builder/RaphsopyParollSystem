import React from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import LoginPage from './pages/Login';
import TwoFactorPage from './pages/TwoFactor';
import ProfilePage from './pages/Profile';
import DashboardPage from './pages/Dashboard';
import Layout from './components/Layout';
import EmployeesList from './features/employees/EmployeesList';
import EmployeeDetail from './features/employees/EmployeeDetail';
import EmployeeForm from './features/employees/EmployeeForm';
import DepartmentsList from './features/departments/DepartmentsList';
import PositionsList from './features/positions/PositionsList';
import DepartmentDetail from './features/departments/DepartmentDetail';
import DepartmentForm from './features/departments/DepartmentForm';
import PositionDetail from './features/positions/PositionDetail';
import PositionForm from './features/positions/PositionForm';
import UsersList from './features/users/UsersList';
import UserDetail from './features/users/UserDetail';
import UserForm from './features/users/UserForm';
import PayrollPage from './pages/Payroll';
import SettingsPage from './pages/Settings';
import RunPayroll from './features/payroll/RunPayroll';
import RunsList from './features/payroll/RunsList';
import RunDetail from './features/payroll/RunDetail';
import NotFoundPage from './pages/NotFound';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ErrorBoundary from './components/ErrorBoundary';
import { ConfirmProvider } from './components/ConfirmProvider';
import TwoFactorManage from './features/security/TwoFactorManage';
import PayslipDetail from './features/payslips/PayslipDetail';
import ExportTemplates from './features/exportProfiles/ExportTemplates';
import ExportProfiles from './features/exportProfiles/ExportProfiles';
import ApprovalWorkflow from './features/approvals/ApprovalWorkflow';
import RolePermissionManagement from './features/roles/RolePermissionManagement';

// Authentication temporarily disabled for development
function ProtectedRoute({ children }) {
  return children; // Always allow access
}

export default function App() {
  return (
    <div>
      <nav className="navbar">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ fontWeight: 600 }}>Rapsody Payroll</span>
          <span style={{ fontSize: '12px', color: '#ff6b35', fontWeight: 'bold' }}>DEV MODE</span>
          <Link to="/">Dashboard</Link>
          <Link to="/employees">Employees</Link>
          <Link to="/payroll">Payroll</Link>
          <Link to="/departments">Departments</Link>
          <Link to="/users">Users</Link>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ fontSize: '12px', color: '#888' }}>No Auth Required</span>
        </div>
      </nav>
      <ErrorBoundary>
        <ConfirmProvider>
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
          <Route path="/employees/new" element={(
            <ProtectedRoute>
              <EmployeeForm />
            </ProtectedRoute>
          )} />
          <Route path="/employees/:id/edit" element={(
            <ProtectedRoute>
              <EmployeeForm />
            </ProtectedRoute>
          )} />
          <Route path="/departments" element={(
            <ProtectedRoute>
              <DepartmentsList />
            </ProtectedRoute>
          )} />
          <Route path="/departments/new" element={(
            <ProtectedRoute>
              <DepartmentForm />
            </ProtectedRoute>
          )} />
          <Route path="/departments/:id" element={(
            <ProtectedRoute>
              <DepartmentDetail />
            </ProtectedRoute>
          )} />
          <Route path="/departments/:id/edit" element={(
            <ProtectedRoute>
              <DepartmentForm />
            </ProtectedRoute>
          )} />

          <Route path="/positions" element={(
            <ProtectedRoute>
              <PositionsList />
            </ProtectedRoute>
          )} />
          <Route path="/positions/new" element={(
            <ProtectedRoute>
              <PositionForm />
            </ProtectedRoute>
          )} />
          <Route path="/positions/:id" element={(
            <ProtectedRoute>
              <PositionDetail />
            </ProtectedRoute>
          )} />
          <Route path="/positions/:id/edit" element={(
            <ProtectedRoute>
              <PositionForm />
            </ProtectedRoute>
          )} />

          <Route path="/users" element={(
            <ProtectedRoute>
              <UsersList />
            </ProtectedRoute>
          )} />
          <Route path="/users/new" element={(
            <ProtectedRoute>
              <UserForm />
            </ProtectedRoute>
          )} />
          <Route path="/users/:id" element={(
            <ProtectedRoute>
              <UserDetail />
            </ProtectedRoute>
          )} />
          <Route path="/users/:id/edit" element={(
            <ProtectedRoute>
              <UserForm />
            </ProtectedRoute>
          )} />
          <Route path="/payroll" element={( 
            <ProtectedRoute>
              <PayrollPage />
            </ProtectedRoute>
          )} />
          <Route path="/payroll/export-profiles" element={(
            <ProtectedRoute>
              <ExportProfiles />
            </ProtectedRoute>
          )} />
          <Route path="/payroll/export-templates" element={(
            <ProtectedRoute>
              <ExportTemplates />
            </ProtectedRoute>
          )} />
          <Route path="/payroll/adjustments" element={( 
            <ProtectedRoute>
              {React.createElement(require('./features/payroll/Adjustments').default)}
            </ProtectedRoute>
          )} />
          <Route path="/simple-adjustments" element={( 
            <ProtectedRoute>
              {React.createElement(require('./features/payroll/SimpleAdjustments').default)}
            </ProtectedRoute>
          )} />
          <Route path="/adjustment-templates" element={( 
            <ProtectedRoute>
              {React.createElement(require('./features/adjustments/AdjustmentTemplates').default)}
            </ProtectedRoute>
          )} />
          <Route path="/employee-overrides" element={( 
            <ProtectedRoute>
              {React.createElement(require('./features/adjustments/EmployeeOverrides').default)}
            </ProtectedRoute>
          )} />
          <Route path="/payroll/run" element={( 
            <ProtectedRoute>
              <RunPayroll />
            </ProtectedRoute>
          )} />
          <Route path="/payroll/runs" element={( 
            <ProtectedRoute>
              <RunsList />
            </ProtectedRoute>
          )} />
          <Route path="/payroll/runs/:id" element={( 
            <ProtectedRoute>
              <RunDetail />
            </ProtectedRoute>
          )} />
          <Route path="/payslips/:id" element={( 
            <ProtectedRoute>
              <PayslipDetail />
            </ProtectedRoute>
          )} />
          <Route path="/settings" element={(
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          )} />
          <Route path="/jobs" element={(
            <ProtectedRoute>
              {React.createElement(require('./features/jobs/JobsDashboard').default)}
            </ProtectedRoute>
          )} />
          <Route path="/security" element={(
            <ProtectedRoute>
              <TwoFactorManage />
            </ProtectedRoute>
          )} />
          <Route path="/admin/approvals" element={(
            <ProtectedRoute>
              <ApprovalWorkflow />
            </ProtectedRoute>
          )} />
          <Route path="/admin/roles" element={(
            <ProtectedRoute>
              <RolePermissionManagement />
            </ProtectedRoute>
          )} />

          <Route path="/login" element={<LoginPage />} />
          <Route path="/2fa" element={<TwoFactorPage />} />
          <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Layout>
        </ConfirmProvider>
      </ErrorBoundary>
      <ToastContainer position="bottom-right" theme="dark" newestOnTop closeOnClick pauseOnFocusLoss={false} />
    </div>
  );
}

