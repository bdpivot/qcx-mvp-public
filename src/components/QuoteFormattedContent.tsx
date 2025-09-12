import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { getDisplayName, groupItemsByCategory, getCategoryTotals } from '@/lib/quoteDisplayUtils';
import { formatCurrency } from '@/lib/formatters';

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

interface QuoteFormattedContentProps {
  quote: Quote;
  adminConfig: any;
  companySettings?: any;
  showDetailLevel: boolean;
}

export function QuoteFormattedContent({ 
  quote, 
  adminConfig, 
  companySettings, 
  showDetailLevel 
}: QuoteFormattedContentProps) {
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
    <div className="print-area space-y-6 print:space-y-4 print:text-black print:bg-white">
      {/* Logo */}
      <div className="text-center">
        {companySettings?.company_logo_url ? (
          <img 
            src={companySettings.company_logo_url} 
            alt={`${companySettings?.company_name || 'Company'} Logo`}
            className="h-16 mx-auto mb-4 print:h-12"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : (
          <div className="h-16 w-32 mx-auto mb-4 bg-muted rounded-lg flex items-center justify-center print:bg-gray-100 print:h-12">
            <span className="text-sm text-muted-foreground print:text-gray-600">
              {companySettings?.company_name || 'Company Logo'}
            </span>
          </div>
        )}
      </div>

      {/* Header */}
      <div className="text-center border-b pb-4 print:border-black">
        <h1 className="text-2xl font-bold text-primary print:text-xl print:text-black">
          Service Quote
        </h1>
        <p className="text-muted-foreground mt-1 print:text-black">
          Prepared by {companySettings?.company_name || 'IT Services Company'}
        </p>
        <p className="text-sm text-muted-foreground print:text-black">
          Quote Date: {new Date().toLocaleDateString()}
        </p>
      </div>

      {/* Customer Information */}
      <div className="grid grid-cols-2 gap-6 print:gap-4">
        <div>
          <h3 className="font-semibold mb-2 print:text-black">Bill To:</h3>
          <div className="space-y-1">
            <p className="font-medium print:text-black">{quote.customerName}</p>
            <p className="text-sm text-muted-foreground print:text-black">{quote.customerEmail}</p>
          </div>
        </div>
        <div>
          <h3 className="font-semibold mb-2 print:text-black">Quote Details:</h3>
          <div className="space-y-1">
            <p className="text-sm print:text-black">Quote #: {quote.id}</p>
            <p className="text-sm print:text-black">Contract Term: {quote.contractTerm} months</p>
            <p className="text-sm print:text-black">
              Status: <span className="print:text-black">{quote.status}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Trial Period Notice */}
      {hasTrialPeriod && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 print:bg-gray-100 print:border-gray-400">
          <h4 className="font-medium text-blue-900 mb-2 print:text-black">90-Day Trial Period</h4>
          <p className="text-sm text-blue-800 print:text-black">
            This 39-month contract includes a 90-day trial period at {formatCurrency(quote.trialMonthlyAmount!)}/month, 
            followed by the standard monthly rates shown below.
          </p>
        </div>
      )}

      {/* MSP Services */}
      {mspItems.length > 0 && (
        <div className="avoid-break">
          <h3 className="font-semibold mb-3 print:text-black">Managed Services & Products</h3>
          <div className="border rounded-lg overflow-hidden print:border-black">
            <table className="w-full print:border-collapse">
              <thead className="bg-muted print:bg-gray-100">
                <tr>
                  <th className="text-left p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Service/Product
                  </th>
                  <th className="text-center p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Qty
                  </th>
                  <th className="text-right p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Unit Price
                  </th>
                  <th className="text-right p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {showDetailLevel ? (
                  mspItems.map((item, index) => (
                    <tr key={item.id} className={`${index % 2 === 0 ? 'bg-background' : 'bg-muted/50'} print:bg-white`}>
                      <td className="p-3 print:border print:border-black print:text-black">
                        <div>
                          <p className="font-medium">{item.productName}</p>
                          <p className="text-sm text-muted-foreground print:text-gray-600">{item.category}</p>
                          {item.description && (
                            <p className="text-xs text-muted-foreground mt-1 print:text-gray-600">{item.description}</p>
                          )}
                        </div>
                      </td>
                      <td className="text-center p-3 print:border print:border-black print:text-black">{item.quantity}</td>
                      <td className="text-right p-3 print:border print:border-black print:text-black">{formatCurrency(item.unitPrice)}</td>
                      <td className="text-right p-3 font-medium print:border print:border-black print:text-black">{formatCurrency(item.total)}</td>
                    </tr>
                  ))
                ) : (
                  Object.entries(groupItemsByCategory(mspItems.map(item => ({ 
                    id: item.id, 
                    name: item.productName,
                    productName: item.productName,
                    category: item.category,
                    quantity: item.quantity, 
                    unitPrice: item.unitPrice, 
                    total: item.total 
                  }))))
                    .map(([category, items]) => {
                      const totals = getCategoryTotals(items);
                      return (
                        <tr key={category} className="bg-background print:bg-white">
                          <td className="p-3 print:border print:border-black print:text-black">
                            <div>
                              <p className="font-medium">{category}</p>
                              <p className="text-xs text-muted-foreground print:text-gray-600">{totals.itemCount} products</p>
                            </div>
                          </td>
                          <td className="text-center p-3 print:border print:border-black print:text-black">{totals.totalQuantity}</td>
                          <td className="text-right p-3 print:border print:border-black print:text-black">-</td>
                          <td className="text-right p-3 font-medium print:border print:border-black print:text-black">{formatCurrency(totals.totalAmount)}</td>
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
        <div className="avoid-break">
          <h3 className="font-semibold mb-3 print:text-black">Microsoft Products & Licensing</h3>
          <div className="border rounded-lg overflow-hidden print:border-black">
            <table className="w-full print:border-collapse">
              <thead className="bg-muted print:bg-gray-100">
                <tr>
                  <th className="text-left p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Product
                  </th>
                  <th className="text-center p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Qty
                  </th>
                  <th className="text-right p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Unit Price
                  </th>
                  <th className="text-right p-3 text-sm font-medium print:border print:border-black print:text-black">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {showDetailLevel ? (
                  microsoftItems.map((item, index) => (
                    <tr key={item.id} className={`${index % 2 === 0 ? 'bg-background' : 'bg-muted/50'} print:bg-white`}>
                      <td className="p-3 print:border print:border-black print:text-black">
                        <div>
                          <p className="font-medium">{item.productName}</p>
                          {item.microsoftName && (
                            <p className="text-sm text-muted-foreground print:text-gray-600">MS: {item.microsoftName}</p>
                          )}
                          {item.description && (
                            <p className="text-xs text-muted-foreground mt-1 print:text-gray-600">{item.description}</p>
                          )}
                        </div>
                      </td>
                      <td className="text-center p-3 print:border print:border-black print:text-black">{item.quantity}</td>
                      <td className="text-right p-3 print:border print:border-black print:text-black">{formatCurrency(item.unitPrice)}</td>
                      <td className="text-right p-3 font-medium print:border print:border-black print:text-black">{formatCurrency(item.total)}</td>
                    </tr>
                  ))
                ) : (
                  Object.entries(groupItemsByCategory(microsoftItems.map(item => ({ 
                    id: item.id, 
                    name: item.productName,
                    productName: item.productName,
                    category: item.category,
                    quantity: item.quantity, 
                    unitPrice: item.unitPrice, 
                    total: item.total 
                  }))))
                    .map(([category, items]) => {
                      const totals = getCategoryTotals(items);
                      return (
                        <tr key={category} className="bg-background print:bg-white">
                          <td className="p-3 print:border print:border-black print:text-black">
                            <div>
                              <p className="font-medium">{category}</p>
                              <p className="text-xs text-muted-foreground print:text-gray-600">{totals.itemCount} products</p>
                            </div>
                          </td>
                          <td className="text-center p-3 print:border print:border-black print:text-black">{totals.totalQuantity}</td>
                          <td className="text-right p-3 print:border print:border-black print:text-black">-</td>
                          <td className="text-right p-3 font-medium print:border print:border-black print:text-black">{formatCurrency(totals.totalAmount)}</td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Separator className="print:border-black" />

      {/* Totals */}
      <div className="flex justify-end avoid-break">
        <div className="w-80 space-y-2">
          <div className="flex justify-between print:text-black">
            <span className="text-muted-foreground print:text-black">Subtotal (before discount):</span>
            <span>{formatCurrency(quote.items.reduce((sum, item) => sum + item.total, 0))}</span>
          </div>
          
          {quote.bottomLineDiscount && quote.bottomLineDiscount > 0 && (
            <div className="flex justify-between text-green-600 print:text-black">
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
          
          <div className="flex justify-between print:text-black">
            <span className="text-muted-foreground print:text-black">Subtotal (after discount):</span>
            <span>{formatCurrency(quote.subtotal)}</span>
          </div>
          
          <div className="flex justify-between print:text-black">
            <span className="text-muted-foreground print:text-black">Tax ({adminConfig.taxRate || 0}%):</span>
            <span>{formatCurrency(quote.tax)}</span>
          </div>
          
          <div className="border-t print:border-black pt-2">
            <div className="flex justify-between text-lg font-bold print:text-black">
              <span>Total:</span>
              <span className="text-primary print:text-black">{formatCurrency(quote.total)}</span>
            </div>
          </div>
          
          {hasTrialPeriod && (
            <div className="text-sm text-blue-600 mt-2 p-2 bg-blue-50 rounded print:text-black print:bg-gray-100">
              <strong>Trial Period:</strong> {formatCurrency(quote.trialMonthlyAmount!)}/month for 90 days
            </div>
          )}
        </div>
      </div>

      {/* Notes */}
      {quote.notes && (
        <div className="avoid-break">
          <h3 className="font-semibold mb-2 print:text-black">Additional Notes</h3>
          <div className="bg-muted p-3 rounded-lg print:bg-gray-100 print:text-black">
            <p className="text-sm whitespace-pre-wrap">{quote.notes}</p>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center text-sm text-muted-foreground border-t pt-4 print:border-black print:text-black">
        <p>Thank you for considering our services. This quote is valid for 30 days.</p>
        <p className="mt-1">
          Contact us at {companySettings?.general_email || 'info@company.com'} or {companySettings?.phone_number || '(555) 123-4567'} for questions.
        </p>
        {companySettings?.website_url && (
          <p className="mt-1">{companySettings.website_url}</p>
        )}
      </div>
    </div>
  );
}