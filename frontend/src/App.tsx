import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { SuperAdminDashboard } from './dashboards/SuperAdmin/SuperAdminDashboard';
import { BankAdminDashboard } from './dashboards/BankAdmin/BankAdminDashboard';
import { TrainerDashboard } from './dashboards/Trainer/TrainerDashboard';
import { BranchManagerDashboard } from './dashboards/BranchManager/BranchManagerDashboard';
import { EmployeeDashboard } from './dashboards/Employee/EmployeeDashboard';
import { CoursesPage } from './pages/CoursesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { LearningPlayerPage } from './pages/LearningPlayerPage';
import { AssessmentPage } from './pages/AssessmentPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { BranchesPage } from './pages/BranchesPage';
import { RolesPage } from './pages/RolesPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';

const RoleDashboardSwitch: React.FC = () => {
  const { user } = useAuth();
  switch (user?.role) {
    case 'SUPER_ADMIN':
      return <SuperAdminDashboard />;
    case 'BANK_ADMIN':
      return <BankAdminDashboard />;
    case 'TRAINER':
      return <TrainerDashboard />;
    case 'BRANCH_MANAGER':
      return <BranchManagerDashboard />;
    default:
      return <EmployeeDashboard />;
  }
};

const Wrap: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <DashboardLayout>{children}</DashboardLayout>
);

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/dashboard"
        element={<ProtectedRoute><Wrap><RoleDashboardSwitch /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/courses"
        element={<ProtectedRoute><Wrap><CoursesPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/courses/:id"
        element={<ProtectedRoute><Wrap><CourseDetailPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/learn/:courseId/:lessonId"
        element={<ProtectedRoute><Wrap><LearningPlayerPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/assessments/:id"
        element={<ProtectedRoute><Wrap><AssessmentPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/certificates"
        element={<ProtectedRoute><Wrap><CertificatesPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/reports"
        element={<ProtectedRoute><Wrap><ReportsPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/notifications"
        element={<ProtectedRoute><Wrap><NotificationsPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/ai-assistant"
        element={<ProtectedRoute><Wrap><AIAssistantPage /></Wrap></ProtectedRoute>}
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BANK_ADMIN', 'BRANCH_MANAGER', 'TRAINER']}>
            <Wrap><UsersPage /></Wrap>
          </ProtectedRoute>
        }
      />
      <Route
        path="/branches"
        element={
          <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BANK_ADMIN']}>
            <Wrap><BranchesPage /></Wrap>
          </ProtectedRoute>
        }
      />
      <Route
        path="/roles"
        element={
          <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BANK_ADMIN']}>
            <Wrap><RolesPage /></Wrap>
          </ProtectedRoute>
        }
      />
      <Route
        path="/audit-logs"
        element={
          <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BANK_ADMIN']}>
            <Wrap><AuditLogsPage /></Wrap>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
            <Wrap><SettingsPage /></Wrap>
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
