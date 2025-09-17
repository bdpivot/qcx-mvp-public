import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Package } from "lucide-react";
import { QuoteTemplateManager } from "@/components/QuoteTemplateManager";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SimpleQuoteTemplateTest } from "@/components/SimpleQuoteTemplateTest";

export default function QuoteTemplates() {
  const navigate = useNavigate();

  console.log("QuoteTemplates page: Component rendering");

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                <Package className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Quote Templates</h1>
                <p className="text-sm text-muted-foreground">Create and manage reusable quote templates</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div style={{ border: '2px solid blue', padding: '20px', margin: '20px' }}>
          <h2 style={{ color: 'blue', fontSize: '24px' }}>DEBUG: Testing Component Loading</h2>
          <p>Step 1: Simple test component</p>
        </div>
        
        <ErrorBoundary>
          <SimpleQuoteTemplateTest />
        </ErrorBoundary>
        
        <div style={{ border: '2px solid orange', padding: '20px', margin: '20px' }}>
          <h2 style={{ color: 'orange', fontSize: '24px' }}>DEBUG: Loading QuoteTemplateManager</h2>
          <p>Step 2: Actual component with error boundary</p>
        </div>
        
        <ErrorBoundary>
          <QuoteTemplateManager />
        </ErrorBoundary>
      </main>
    </div>
  );
}