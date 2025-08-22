import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { getDisplayName, groupItemsByCategory, getCategoryTotals, loadDetailLevelPreference, saveDetailLevelPreference } from '@/lib/quoteDisplayUtils';
import { formatCurrency } from '@/lib/formatters';
import { Download, Printer, X, List, Grid } from 'lucide-react';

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
  onPrintPDF: (type: 'order' | 'addendum') => void;
}

export function QuotePreview({ open, onOpenChange, quote, adminConfig, onPrintPDF }: QuotePreviewProps) {
  const [showDetailLevel, setShowDetailLevel] = React.useState(loadDetailLevelPreference());

  const toggleDetailLevel = () => {
    const newDetailLevel = !showDetailLevel;
    setShowDetailLevel(newDetailLevel);
    saveDetailLevelPreference(newDetailLevel);
  };
  const handlePrint = () => {
    window.print();
  };

  const microsoftItems = quote.items.filter(item => 
    item.category.toLowerCase().includes('microsoft') || 
    item.category.toLowerCase().includes('licensing') ||
    item.microsoftName
  );

  const mspItems = quote.items.filter(item => 
    !microsoftItems.find(msItem => msItem.id === item.id)
  );

  const hasTrialPeriod = quote.contractTerm === 39 && quote.trialMonthlyAmount && quote.trialMonthlyAmount > 0;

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

        <div className="space-y-6 print:space-y-4">
          {/* Logo */}
          <div className="text-center">
            {adminConfig.companyLogo ? (
              <img 
                src={adminConfig.companyLogo} 
                alt={`${adminConfig.companyName || 'Company'} Logo`}
                className="h-16 mx-auto mb-4"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <div className="h-16 w-32 mx-auto mb-4 bg-muted rounded-lg flex items-center justify-center">
                <span className="text-sm text-muted-foreground">Logo</span>
              </div>
            )}
          </div>

          {/* Header */}
          <div className="text-center border-b pb-4">
            <h1 className="text-2xl font-bold text-primary">Service Quote</h1>
            <p className="text-muted-foreground mt-1">
              Prepared by {adminConfig.companyName || 'IT Services Company'}
            </p>
            <p className="text-sm text-muted-foreground">
              Quote Date: {new Date().toLocaleDateString()}
            </p>
          </div>

          {/* Customer Information */}
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h3 className="font-semibold mb-2">Bill To:</h3>
              <div className="space-y-1">
                <p className="font-medium">{quote.customerName}</p>
                <p className="text-sm text-muted-foreground">{quote.customerEmail}</p>
              </div>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Quote Details:</h3>
              <div className="space-y-1">
                <p className="text-sm">Quote #: {quote.id}</p>
                <p className="text-sm">Contract Term: {quote.contractTerm} months</p>
                <p className="text-sm">Status: <Badge variant="outline">{quote.status}</Badge></p>
              </div>
            </div>
          </div>

          {/* Trial Period Notice */}
          {hasTrialPeriod && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-medium text-blue-900 mb-2">90-Day Trial Period</h4>
              <p className="text-sm text-blue-800">
                This 39-month contract includes a 90-day trial period at {formatCurrency(quote.trialMonthlyAmount!)}/month, 
                followed by the standard monthly rates shown below.
              </p>
            </div>
          )}

          {/* MSP Services */}
          {mspItems.length > 0 && (
            <div>
              <h3 className="font-semibold mb-3">Managed Services & Products</h3>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-3 text-sm font-medium">Service/Product</th>
                      <th className="text-center p-3 text-sm font-medium">Qty</th>
                      <th className="text-right p-3 text-sm font-medium">Unit Price</th>
                      <th className="text-right p-3 text-sm font-medium">Total</th>
                    </tr>
                  </thead>
                   <tbody>
                    {showDetailLevel ? (
                      mspItems.map((item, index) => (
                        <tr key={item.id} className={index % 2 === 0 ? 'bg-background' : 'bg-muted/50'}>
                          <td className="p-3">
                            <div>
                              <p className="font-medium">{getDisplayName({ id: item.id, name: item.productName, productName: item.productName, category: item.category, quantity: item.quantity, unitPrice: item.unitPrice, total: item.total }, true)}</p>
                              <p className="text-sm text-muted-foreground">{item.category}</p>
                              {item.description && (
                                <p className="text-xs text-muted-foreground mt-1">{item.description}</p>
                              )}
                            </div>
                          </td>
                          <td className="text-center p-3">{item.quantity}</td>
                          <td className="text-right p-3">{formatCurrency(item.unitPrice)}</td>
                          <td className="text-right p-3 font-medium">{formatCurrency(item.total)}</td>
                        </tr>
                      ))
                    ) : (
                      Object.entries(groupItemsByCategory(mspItems.map(item => ({ 
                        ...item, 
                        id: item.id, 
                        name: item.productName,
                        quantity: item.quantity, 
                        unitPrice: item.unitPrice, 
                        total: item.total 
                      }))))
                        .map(([category, items]) => {
                          const totals = getCategoryTotals(items);
                          return (
                            <tr key={category} className="bg-background">
                              <td className="p-3">
                                <div>
                                  <p className="font-medium">{category}</p>
                                  <p className="text-xs text-muted-foreground">{totals.itemCount} products</p>
                                </div>
                              </td>
                              <td className="text-center p-3">{totals.totalQuantity}</td>
                              <td className="text-right p-3">-</td>
                              <td className="text-right p-3 font-medium">{formatCurrency(totals.totalAmount)}</td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Microsoft Products */}
          {microsoftItems.length > 0 && (
            <div>
              <h3 className="font-semibold mb-3">Microsoft Products & Licensing</h3>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-3 text-sm font-medium">Product</th>
                      <th className="text-center p-3 text-sm font-medium">Qty</th>
                      <th className="text-right p-3 text-sm font-medium">Unit Price</th>
                      <th className="text-right p-3 text-sm font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {showDetailLevel ? (
                      microsoftItems.map((item, index) => (
                        <tr key={item.id} className={index % 2 === 0 ? 'bg-background' : 'bg-muted/50'}>
                          <td className="p-3">
                            <div>
                              <p className="font-medium">{getDisplayName({ id: item.id, name: item.productName, productName: item.productName, category: item.category, quantity: item.quantity, unitPrice: item.unitPrice, total: item.total }, true)}</p>
                              {item.microsoftName && (
                                <p className="text-sm text-muted-foreground">MS: {item.microsoftName}</p>
                              )}
                              {item.description && (
                                <p className="text-xs text-muted-foreground mt-1">{item.description}</p>
                              )}
                            </div>
                          </td>
                          <td className="text-center p-3">{item.quantity}</td>
                          <td className="text-right p-3">{formatCurrency(item.unitPrice)}</td>
                          <td className="text-right p-3 font-medium">{formatCurrency(item.total)}</td>
                        </tr>
                      ))
                    ) : (
                      Object.entries(groupItemsByCategory(microsoftItems.map(item => ({ 
                        ...item, 
                        id: item.id, 
                        name: item.productName,
                        quantity: item.quantity, 
                        unitPrice: item.unitPrice, 
                        total: item.total 
                      }))))
                        .map(([category, items]) => {
                          const totals = getCategoryTotals(items);
                          return (
                            <tr key={category} className="bg-background">
                              <td className="p-3">
                                <div>
                                  <p className="font-medium">{category}</p>
                                  <p className="text-xs text-muted-foreground">{totals.itemCount} products</p>
                                </div>
                              </td>
                              <td className="text-center p-3">{totals.totalQuantity}</td>
                              <td className="text-right p-3">-</td>
                              <td className="text-right p-3 font-medium">{formatCurrency(totals.totalAmount)}</td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <Separator />

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-80 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal (before discount):</span>
                <span>{formatCurrency(quote.items.reduce((sum, item) => sum + item.total, 0))}</span>
              </div>
              
              {quote.bottomLineDiscount && quote.bottomLineDiscount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Bottom Line Discount ({quote.bottomLineDiscount}%):</span>
                  <span>
                    -{formatCurrency(
                      quote.items
                        .filter(item => 
                          item.category.toLowerCase().includes('managed') || 
                          item.category.toLowerCase().includes('security') ||
                          item.category.toLowerCase().includes('backup') ||
                          item.productName.toLowerCase().includes('complete care') ||
                          item.productName.toLowerCase().includes('noah')
                        )
                        .reduce((sum, item) => sum + (item.total * (quote.bottomLineDiscount || 0) / 100), 0)
                    )}
                  </span>
                </div>
              )}
              
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal (after discount):</span>
                <span>{formatCurrency(quote.subtotal)}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax ({adminConfig.taxRate || 0}%):</span>
                <span>{formatCurrency(quote.tax)}</span>
              </div>
              
              <Separator />
              
              <div className="flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span className="text-primary">{formatCurrency(quote.total)}</span>
              </div>
              
              {hasTrialPeriod && (
                <div className="text-sm text-blue-600 mt-2 p-2 bg-blue-50 rounded">
                  <strong>Trial Period:</strong> {formatCurrency(quote.trialMonthlyAmount!)}/month for 90 days
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          {quote.notes && (
            <div>
              <h3 className="font-semibold mb-2">Additional Notes</h3>
              <div className="bg-muted p-3 rounded-lg">
                <p className="text-sm whitespace-pre-wrap">{quote.notes}</p>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="text-center text-sm text-muted-foreground border-t pt-4">
            <p>Thank you for considering our services. This quote is valid for 30 days.</p>
            <p className="mt-1">
              Contact us at {adminConfig.generalEmail || 'info@company.com'} or {adminConfig.phoneNumber || '(555) 123-4567'} for questions.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}