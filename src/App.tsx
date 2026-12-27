import { AppProvider, useApp } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ServicesPage } from './pages/ServicesPage';
import { FindWorkerPage } from './pages/FindWorkerPage';
import { HireStaffPage } from './pages/HireStaffPage';
import { ApplyJobPage } from './pages/ApplyJobPage';
import { WorkerProfilePage } from './pages/WorkerProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { EmployerDashboardPage } from './pages/EmployerDashboardPage';
import { WorkerDashboardPage } from './pages/WorkerDashboardPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  HowItWorksPage,
  LegalPage,
  PricingPage,
  TrainingCenterPage,
} from './pages/InfoPages';

function RouteView() {
  const { route } = useApp();

  switch (route) {
    case '/':
      return <HomePage />;
    case '/about':
      return <AboutPage />;
    case '/domestic-services':
      return <ServicesPage group="domestic" />;
    case '/security-services':
      return <ServicesPage group="security" />;
    case '/find-worker':
      return <FindWorkerPage />;
    case '/hire-staff':
      return <HireStaffPage />;
    case '/apply':
      return <ApplyJobPage />;
    case '/training-center':
      return <TrainingCenterPage />;
    case '/pricing':
      return <PricingPage />;
    case '/how-it-works':
      return <HowItWorksPage />;
    case '/faq':
      return <FaqPage />;
    case '/contact':
      return <ContactPage />;
    case '/privacy':
      return <LegalPage type="privacy" />;
    case '/terms':
      return <LegalPage type="terms" />;
    case '/login':
      return <LoginPage />;
    case '/register':
      return <RegisterPage />;
    case '/worker-profile':
      return <WorkerProfilePage />;
    case '/employer-dashboard':
      return <EmployerDashboardPage />;
    case '/worker-dashboard':
      return <WorkerDashboardPage />;
    case '/admin':
      return <AdminDashboardPage />;
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Layout>
          <RouteView />
        </Layout>
      </AppProvider>
    </ErrorBoundary>
  );
}
