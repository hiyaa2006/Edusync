import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { RoleGuard } from './features/auth/RoleGuard';
import { LoginPage } from './features/auth/LoginPage';
import { UnauthorizedRolePage } from './features/auth/UnauthorizedRolePage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { SubjectsPage } from './features/subjects/SubjectsPage';
import { StudyMaterialsPage } from './features/materials/StudyMaterialsPage';
import { PracticePage } from './features/practice/PracticePage';
import { DoubtSolverPage } from './features/doubts/DoubtSolverPage';
import { AssignmentsPage } from './features/assignments/AssignmentsPage';
import { PerformancePage } from './features/performance/PerformancePage';
import { RevisionPlannerPage } from './features/revision/RevisionPlannerPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<UnauthorizedRolePage />} />
      <Route
        path="/*"
        element={
          <RoleGuard allowedRoles={['STUDENT']}>
            <AppShell>
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/subjects" element={<SubjectsPage />} />
                <Route path="/materials" element={<StudyMaterialsPage />} />
                <Route path="/practice" element={<PracticePage />} />
                <Route path="/doubts" element={<DoubtSolverPage />} />
                <Route path="/assignments" element={<AssignmentsPage />} />
                <Route path="/performance" element={<PerformancePage />} />
                <Route path="/revision" element={<RevisionPlannerPage />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </AppShell>
          </RoleGuard>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
