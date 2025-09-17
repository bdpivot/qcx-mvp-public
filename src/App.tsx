import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./hooks/useAuth";
import { AuthLayout } from "./components/AuthLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Index from "./pages/Index";
import QuoteCalculator from "./pages/QuoteCalculator";
import QuoteList from "./pages/QuoteList";
import { ManagedServicesWizard } from "./components/ManagedServicesWizard";
import { BrandingCustomizer } from "./components/BrandingCustomizer";
import { AdminPanel } from "./components/AdminPanel";
import AdminDashboard from "./pages/AdminDashboard";
import ManagerDashboard from "@/pages/ManagerDashboard";
import RepDashboard from "./pages/RepDashboard";
import CustomerDashboard from "./pages/CustomerDashboard";
import NotFound from "./pages/NotFound";
import NewNDA from "./pages/NewNDA";
import NDAList from "./pages/NDAList";
import NDADetails from "./pages/NDADetails";
import CustomerNDAPortal from "./pages/CustomerNDAPortal";
import SecurePortal from "./pages/SecurePortal";
import HelpDocumentation from "./pages/HelpDocumentation";
import LegalTemplates from "./pages/LegalTemplates";
import LegalAgreements from "./pages/LegalAgreements";
import QuoteTemplates from "./pages/QuoteTemplates";
import UserManagement from "./pages/UserManagement";
import SecurityAuditLogs from "./pages/SecurityAuditLogs";
import AdminPricing from "./pages/AdminPricing";
import WorkflowGuide from "./pages/WorkflowGuide";
import BugReports from "./pages/BugReports";
import { SecurityMonitor } from "./components/SecurityMonitor";
import { SessionTimeoutManager } from "./components/SessionTimeoutManager";
import { ManagementReport } from "./components/ManagementReport";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
        <AuthLayout>
          <SecurityMonitor />
          <SessionTimeoutManager />
          <Routes>
              {/* Main Dashboard Route */}
              <Route path="/" element={<Index />} />
              
              {/* Role-based Dashboard Routes */}
              <Route path="/dashboard/admin" element={
                <ProtectedRoute requiredRole="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              } />
              <Route path="/dashboard/rep" element={
                <ProtectedRoute requiredRole="rep">
                  <RepDashboard />
                </ProtectedRoute>
              } />
              <Route path="/dashboard/customer" element={
                <ProtectedRoute requiredRole="customer">
                  <CustomerDashboard />
                </ProtectedRoute>
              } />
              <Route path="/dashboard/manager" element={
                <ProtectedRoute requiredRole="manager">
                  <ManagerDashboard />
                </ProtectedRoute>
              } />
              
              {/* Business Tools Routes */}
              <Route path="/quotes" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <QuoteList />
                </ProtectedRoute>
              } />
              <Route path="/quotes/new" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <QuoteCalculator />
                </ProtectedRoute>
              } />
              <Route path="/quotes/edit/:id" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <QuoteCalculator />
                </ProtectedRoute>
              } />
              <Route path="/managed-services" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <ManagedServicesWizard />
                </ProtectedRoute>
              } />
              
              {/* Legal Document Routes */}
              <Route path="/legal-agreements" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <LegalAgreements />
                </ProtectedRoute>
              } />
              <Route path="/nda" element={<Navigate to="/legal-agreements" replace />} />
              <Route path="/nda/list" element={<Navigate to="/legal-agreements" replace />} />
              <Route path="/nda/new" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <NewNDA />
                </ProtectedRoute>
              } />
              <Route path="/nda/:id" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <NDADetails />
                </ProtectedRoute>
              } />
              <Route path="/customer/nda/:token" element={<CustomerNDAPortal />} />
              <Route path="/secure-portal" element={<SecurePortal />} />
              <Route path="/help" element={<HelpDocumentation />} />
              <Route path="/bug-reports" element={<BugReports />} />
              
              {/* Admin Routes */}
              <Route path="/admin" element={
                <ProtectedRoute requiredRole="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              } />
              <Route path="/admin/users" element={
                <ProtectedRoute requiredRole="admin">
                  <UserManagement />
                </ProtectedRoute>
              } />
              <Route path="/admin/security-audit" element={
                <ProtectedRoute requiredRole="admin">
                  <SecurityAuditLogs />
                </ProtectedRoute>
              } />
              <Route path="/admin/settings" element={
                <ProtectedRoute requiredRole="admin">
                  <AdminPanel />
                </ProtectedRoute>
              } />
              <Route path="/admin/templates" element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <LegalTemplates />
                </ProtectedRoute>
              } />
              <Route path="/admin/quote-templates" element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <QuoteTemplates />
                </ProtectedRoute>
              } />
              <Route path="/admin/pricing" element={
                <ProtectedRoute requiredRole="admin">
                  <AdminPricing />
                </ProtectedRoute>
              } />
              <Route path="/admin/workflow-guide" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <WorkflowGuide />
                </ProtectedRoute>
              } />
              <Route path="/reports" element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <div className="container mx-auto py-6">
                    <ManagementReport />
                  </div>
                </ProtectedRoute>
              } />
              
              {/* Settings Routes */}
              <Route path="/settings" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <BrandingCustomizer />
                </ProtectedRoute>
              } />
              
              {/* Catch-all Route */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthLayout>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
