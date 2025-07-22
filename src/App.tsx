import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./hooks/useAuth";
import { AuthLayout } from "./components/AuthLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Index from "./pages/Index";
import QuoteCalculator from "./pages/QuoteCalculator";
import { ManagedServicesWizard } from "./components/ManagedServicesWizard";
import { BrandingCustomizer } from "./components/BrandingCustomizer";
import { AdminPanel } from "./components/AdminPanel";
import AdminDashboard from "./pages/AdminDashboard";
import RepDashboard from "./pages/RepDashboard";
import CustomerDashboard from "./pages/CustomerDashboard";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthLayout>
            <Routes>
              <Route path="/" element={<Index />} />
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
              <Route path="/quotes" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <QuoteCalculator />
                </ProtectedRoute>
              } />
              <Route path="/managed-services" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <ManagedServicesWizard />
                </ProtectedRoute>
              } />
              <Route path="/settings" element={
                <ProtectedRoute allowedRoles={['admin', 'rep']}>
                  <BrandingCustomizer />
                </ProtectedRoute>
              } />
              <Route path="/admin" element={
                <ProtectedRoute requiredRole="admin">
                  <AdminPanel />
                </ProtectedRoute>
              } />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthLayout>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
