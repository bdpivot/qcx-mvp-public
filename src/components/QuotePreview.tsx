import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { loadDetailLevelPreference, saveDetailLevelPreference } from '@/lib/quoteDisplayUtils';
import { Download, Printer, List, Grid } from 'lucide-react';
import { QuoteFormattedContent } from './QuoteFormattedContent';

interface QuoteItem {
  id: string;
  category: string;
  productName: string;
  microsoftName?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  total: number;
  description?: string;
}

interface Quote {
  id: string;
  customerName: string;
  customerEmail: string;
  createdDate: string;
  status: 'draft' | 'sent' | 'approved' | 'rejected';
  items: QuoteItem[];
  subtotal: number;
  tax: number;
  total: number;
  notes: string;
  contractTerm?: 12 | 24 | 36 | 39;
  trialMonthlyAmount?: number;
  bottomLineDiscount?: number;
}

interface QuotePreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quote: Quote;
  adminConfig: any;
  companySettings?: any;
  onPrintPDF: (type: 'order' | 'addendum') => void;
}

export function QuotePreview({ open, onOpenChange, quote, adminConfig, companySettings, onPrintPDF }: QuotePreviewProps) {
  const [showDetailLevel, setShowDetailLevel] = React.useState(loadDetailLevelPreference());

  const toggleDetailLevel = () => {
    const newDetailLevel = !showDetailLevel;
    setShowDetailLevel(newDetailLevel);
    saveDetailLevelPreference(newDetailLevel);
  };

  const handlePrint = () => {
    // Give the DOM a moment to update, then print
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const handleGenerateQuotePDF = async () => {
    try {
      const { supabase } = await import('@/integrations/supabase/client');
      
      const response = await supabase.functions.invoke('generate-quote-pdf', {
        body: {
          quote,
          companySettings,
          adminConfig,
          type: 'quote'
        }
      });

      if (response.error) {
        console.error('PDF generation error:', response.error);
        return;
      }

      // Create blob URL and download
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `quote-${quote.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error generating quote PDF:', error);
    }
  };

  const microsoftItems = quote.items.filter(item => 
    item.category.toLowerCase().includes('microsoft') || 
    item.category.toLowerCase().includes('licensing') ||
    item.microsoftName
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle>Quote Preview</DialogTitle>
              <DialogDescription>
                Preview your quote before generating PDF
              </DialogDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleDetailLevel}
                className="flex items-center gap-2"
              >
                {showDetailLevel ? <List className="h-4 w-4" /> : <Grid className="h-4 w-4" />}
                {showDetailLevel ? 'Summary' : 'Detail'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleGenerateQuotePDF()}
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Quote PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPrintPDF('order')}
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Order PDF
              </Button>
              {microsoftItems.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPrintPDF('addendum')}
                  className="flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  MS Addendum
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="flex items-center gap-2"
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
            </div>
          </div>
        </DialogHeader>

        <QuoteFormattedContent 
          quote={quote}
          adminConfig={adminConfig}
          companySettings={companySettings}
          showDetailLevel={showDetailLevel}
        />
      </DialogContent>
    </Dialog>
  );
}