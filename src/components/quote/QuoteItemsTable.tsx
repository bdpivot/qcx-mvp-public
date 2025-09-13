import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Trash2, ShoppingCart } from 'lucide-react';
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
  primaryVendor?: string;
  pricingModel?: string;
  isManaged?: boolean;
  isProduct?: boolean;
}

interface QuoteItemsTableProps {
  items: QuoteItem[];
  onUpdateItem: (id: string, updates: Partial<QuoteItem>) => void;
  onRemoveItem: (id: string) => void;
}

export const QuoteItemsTable: React.FC<QuoteItemsTableProps> = ({
  items,
  onUpdateItem,
  onRemoveItem
}) => {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Quote Items
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            No items added to quote yet. Use the product selector above to add items.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5" />
          Quote Items ({items.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left p-2">Category</th>
                <th className="text-left p-2">Product</th>
                <th className="text-right p-2">Quantity</th>
                <th className="text-right p-2">Unit Price</th>
                <th className="text-right p-2">Total</th>
                <th className="text-center p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b hover:bg-muted/50">
                  <td className="p-2">
                    <Badge variant="outline">{item.category}</Badge>
                  </td>
                  <td className="p-2">
                    <div className="space-y-1">
                      <div className="font-medium">{item.productName}</div>
                      {item.microsoftName && (
                        <div className="text-sm text-muted-foreground">
                          Microsoft: {item.microsoftName}
                        </div>
                      )}
                      {item.description && (
                        <div className="text-sm text-muted-foreground">
                          {item.description}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="p-2 text-right">
                    <Input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => onUpdateItem(item.id, { 
                        quantity: parseInt(e.target.value) || 0 
                      })}
                      className="w-20 text-right"
                      min="0"
                    />
                  </td>
                  <td className="p-2 text-right">
                    <Input
                      type="number"
                      value={item.unitPrice}
                      onChange={(e) => onUpdateItem(item.id, { 
                        unitPrice: parseFloat(e.target.value) || 0 
                      })}
                      className="w-24 text-right"
                      step="0.01"
                      min="0"
                    />
                  </td>
                  <td className="p-2 text-right font-medium">
                    {formatCurrency(item.total)}
                  </td>
                  <td className="p-2 text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onRemoveItem(item.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};