import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Calculator, TrendingUp, Percent } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';

interface QuoteSummaryProps {
  subtotal: number;
  tax: number;
  total: number;
  itemCount: number;
  contractTerm: 12 | 24 | 36 | 39;
  trialMonthlyAmount: number;
  bottomLineDiscount: number;
}

export const QuoteSummary: React.FC<QuoteSummaryProps> = ({
  subtotal,
  tax,
  total,
  itemCount,
  contractTerm,
  trialMonthlyAmount,
  bottomLineDiscount
}) => {
  const monthlyRecurringTotal = total;
  const annualTotal = monthlyRecurringTotal * 12;
  const contractTotal = monthlyRecurringTotal * contractTerm;
  const trialSavings = trialMonthlyAmount > 0 ? (monthlyRecurringTotal - trialMonthlyAmount) * 3 : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5" />
          Quote Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Basic Totals */}
        <div className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Items ({itemCount})</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          
          {bottomLineDiscount > 0 && (
            <div className="flex justify-between text-green-600">
              <span className="flex items-center gap-1">
                <Percent className="h-4 w-4" />
                Discount ({bottomLineDiscount}%)
              </span>
              <span>-{formatCurrency(subtotal * (bottomLineDiscount / 100))}</span>
            </div>
          )}
          
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tax</span>
            <span>{formatCurrency(tax)}</span>
          </div>
          
          <Separator />
          
          <div className="flex justify-between text-lg font-semibold">
            <span>Monthly Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
        </div>

        {/* Contract Details */}
        <Separator />
        
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <TrendingUp className="h-4 w-4" />
            Contract Overview
          </div>
          
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Annual Total</span>
              <span className="font-medium">{formatCurrency(annualTotal)}</span>
            </div>
            
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {contractTerm}-Month Contract Total
              </span>
              <span className="font-medium">{formatCurrency(contractTotal)}</span>
            </div>
            
            {trialMonthlyAmount > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Trial Amount (3 months)</span>
                  <span className="font-medium">{formatCurrency(trialMonthlyAmount * 3)}</span>
                </div>
                
                <div className="flex justify-between text-green-600">
                  <span>Trial Savings (3 months)</span>
                  <span className="font-medium">{formatCurrency(trialSavings)}</span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Effective Contract Total
                  </span>
                  <span className="font-medium">
                    {formatCurrency(contractTotal - trialSavings)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Summary Badges */}
        <div className="flex flex-wrap gap-2 pt-2">
          <Badge variant="secondary">
            {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
          </Badge>
          <Badge variant="secondary">
            {contractTerm} Month Contract
          </Badge>
          {trialMonthlyAmount > 0 && (
            <Badge variant="outline" className="text-green-600 border-green-600">
              3-Month Trial
            </Badge>
          )}
          {bottomLineDiscount > 0 && (
            <Badge variant="outline" className="text-green-600 border-green-600">
              {bottomLineDiscount}% Discount
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
};