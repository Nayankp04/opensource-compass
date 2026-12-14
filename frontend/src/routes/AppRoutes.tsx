import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AIAssistantPage } from '../pages/AIAssistantPage';
import { ContributionsPage } from '../pages/ContributionsPage';
import { DashboardPage } from '../pages/DashboardPage';
import { DiscoverIssuesPage } from '../pages/DiscoverIssuesPage';
import { DiscoverRepositoriesPage } from '../pages/DiscoverRepositoriesPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { IssueDetailsPage } from '../pages/IssueDetailsPage';
import { LandingPage } from '../pages/LandingPage';
import { LearningPage } from '../pages/LearningPage';
import { LoginPage } from '../pages/LoginPage';
import { AuthCallbackPage } from '../pages/AuthCallbackPage';
import { AnalyzingProfilePage } from '../pages/AnalyzingProfilePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { ProfileIntelligencePage } from '../pages/ProfileIntelligencePage';
import { RegisterPage } from '../pages/RegisterPage';
import { RepositoryDetailsPage } from '../pages/RepositoryDetailsPage';
import { RepositoryIntelligencePage } from '../pages/RepositoryIntelligencePage';
import { SavedItemsPage } from '../pages/SavedItemsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { TestingLabPage } from '../pages/TestingLabPage';
import { ProtectedRoute } from './ProtectedRoute';

function PageTransition({ children }: { children: React.ReactNode }) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <>{children}</>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function AppRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><LandingPage /></PageTransition>} />
        <Route path="/login" element={<PageTransition><LoginPage /></PageTransition>} />
        <Route path="/auth/callback" element={<PageTransition><AuthCallbackPage /></PageTransition>} />
        <Route
          path="/analyzing"
          element={
            <ProtectedRoute>
              <PageTransition><AnalyzingProfilePage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route path="/register" element={<PageTransition><RegisterPage /></PageTransition>} />
        <Route path="/forgot-password" element={<PageTransition><ForgotPasswordPage /></PageTransition>} />

        {/* Multi-page Discovery & Detail Routes (accessible both publicly and when signed in) */}
        <Route path="/repositories" element={<PageTransition><DiscoverRepositoriesPage /></PageTransition>} />
        <Route path="/discover" element={<PageTransition><DiscoverRepositoriesPage /></PageTransition>} />
        <Route path="/repositories/:id" element={<PageTransition><RepositoryDetailsPage /></PageTransition>} />
        <Route path="/issues" element={<PageTransition><DiscoverIssuesPage /></PageTransition>} />
        <Route path="/issues/:id" element={<PageTransition><IssueDetailsPage /></PageTransition>} />

        {/* Protected SaaS Workspace Routes */}
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <PageTransition><OnboardingPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <PageTransition><DashboardPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <PageTransition><ProfileIntelligencePage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile-intelligence"
          element={
            <ProtectedRoute>
              <PageTransition><ProfileIntelligencePage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/contribution-guide/:issueId"
          element={
            <ProtectedRoute>
              <PageTransition><IssueDetailsPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai-assistant"
          element={
            <ProtectedRoute>
              <PageTransition><AIAssistantPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/contributions"
          element={
            <ProtectedRoute>
              <PageTransition><ContributionsPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/repository-intelligence"
          element={
            <ProtectedRoute>
              <PageTransition><RepositoryIntelligencePage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/research-evaluation"
          element={
            <ProtectedRoute>
              <PageTransition><RepositoryIntelligencePage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/testing-lab"
          element={
            <ProtectedRoute>
              <PageTransition><TestingLabPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/learning"
          element={
            <ProtectedRoute>
              <PageTransition><LearningPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/saved"
          element={
            <ProtectedRoute>
              <PageTransition><SavedItemsPage /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <PageTransition><SettingsPage /></PageTransition>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AnimatePresence>
  );
}
