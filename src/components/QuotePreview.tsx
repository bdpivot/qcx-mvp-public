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
  onPrint: (type: 'order' | 'addendum') => void;
}

export function QuotePreview({ open, onOpenChange, quote, adminConfig, companySettings, onPrint }: QuotePreviewProps) {
  const [showDetailLevel, setShowDetailLevel] = React.useState(loadDetailLevelPreference());

  const toggleDetailLevel = () => {
    const newDetailLevel = !showDetailLevel;
    setShowDetailLevel(newDetailLevel);
    saveDetailLevelPreference(newDetailLevel);
  };

  const handlePrint = async () => {
    try {
      const { generateQuoteHTML, downloadHTMLDocument } = await import('@/lib/pdfUtils');
      const htmlContent = generateQuoteHTML(quote, 'order', adminConfig);
      const filename = `Quote-${quote.customerName || quote.id}`;
      
      downloadHTMLDocument(htmlContent, filename, { openPrintDialog: true });
    } catch (error) {
      console.error('Error preparing print document:', error);
    }
  };

  const handleGenerateQuotePDF = async () => {
    try {
      // Import both traditional utils and new client-side generator
      const { generateQuoteHTML } = await import('@/lib/pdfUtils');
      const { generatePDFFromHTML: clientGeneratePDF, downloadPDFBlob, downloadHTMLFallback } = await import('@/lib/clientPdfGenerator');
      
      const htmlContent = generateQuoteHTML(quote, 'order', adminConfig);
      const filename = `Quote-${quote.customerName || quote.id}`;
      
      // Try client-side PDF generation first
      const result = await clientGeneratePDF(htmlContent, filename);
      
      if (result.success && result.pdfBlob) {
        downloadPDFBlob(result.pdfBlob, filename);
      } else {
        console.warn('Client-side PDF generation failed, using HTML fallback:', result.error);
        downloadHTMLFallback(htmlContent, filename);
      }
    } catch (error) {
      console.error('Quote PDF generation failed:', error);
      // Final fallback
      const { generateQuoteHTML, downloadHTMLDocument } = await import('@/lib/pdfUtils');
      const htmlContent = generateQuoteHTML(quote, 'order', adminConfig);
      downloadHTMLDocument(htmlContent, `Quote-${quote.customerName || quote.id}`);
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
                onClick={() => onPrint('order')}
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Order PDF
              </Button>
              {microsoftItems.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPrint('addendum')}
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