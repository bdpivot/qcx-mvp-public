import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { User, Mail, FileText, Calendar } from 'lucide-react';

interface QuoteCustomerInfoProps {
  customerName: string;
  customerEmail: string;
  notes: string;
  contractTerm: 12 | 24 | 36 | 39;
  trialMonthlyAmount: number;
  bottomLineDiscount: number;
  onCustomerInfoChange: (name: string, email: string) => void;
  onNotesChange: (notes: string) => void;
  onContractTermChange: (term: 12 | 24 | 36 | 39) => void;
  onTrialAmountChange: (amount: number) => void;
  onBottomDiscountChange: (discount: number) => void;
}

export const QuoteCustomerInfo: React.FC<QuoteCustomerInfoProps> = ({
  customerName,
  customerEmail,
  notes,
  contractTerm,
  trialMonthlyAmount,
  bottomLineDiscount,
  onCustomerInfoChange,
  onNotesChange,
  onContractTermChange,
  onTrialAmountChange,
  onBottomDiscountChange
}) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5" />
          Customer Information
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="customerName">Customer Name</Label>
            <Input
              id="customerName"
              value={customerName}
              onChange={(e) => onCustomerInfoChange(e.target.value, customerEmail)}
              placeholder="Enter customer name"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="customerEmail">Customer Email</Label>
            <Input
              id="customerEmail"
              type="email"
              value={customerEmail}
              onChange={(e) => onCustomerInfoChange(customerName, e.target.value)}
              placeholder="Enter customer email"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="contractTerm">Contract Term</Label>
            <Select value={contractTerm.toString()} onValueChange={(value) => onContractTermChange(parseInt(value) as 12 | 24 | 36 | 39)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="12">12 months</SelectItem>
                <SelectItem value="24">24 months</SelectItem>
                <SelectItem value="36">36 months</SelectItem>
                <SelectItem value="39">39 months</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="trialAmount">Trial Monthly Amount</Label>
            <Input
              id="trialAmount"
              type="number"
              value={trialMonthlyAmount}
              onChange={(e) => onTrialAmountChange(parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              step="0.01"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bottomDiscount">Bottom Line Discount (%)</Label>
            <Input
              id="bottomDiscount"
              type="number"
              value={bottomLineDiscount}
              onChange={(e) => onBottomDiscountChange(parseFloat(e.target.value) || 0)}
              placeholder="0"
              min="0"
              max="100"
              step="0.1"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Add any notes or special instructions..."
            rows={3}
          />
        </div>
      </CardContent>
    </Card>
  );
};