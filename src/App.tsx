import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./hooks/useAuth";
import { AuthLayout } from "./components/AuthLayout";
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
              <Route path="/dashboard/admin" element={<AdminDashboard />} />
              <Route path="/dashboard/rep" element={<RepDashboard />} />
              <Route path="/dashboard/customer" element={<CustomerDashboard />} />
              <Route path="/quotes" element={<QuoteCalculator />} />
              <Route path="/managed-services" element={<ManagedServicesWizard />} />
              <Route path="/settings" element={<BrandingCustomizer />} />
              <Route path="/admin" element={<AdminPanel />} />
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
