import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";

interface ManagedServiceItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  cost: number;
  total: number;
  setupFee?: number;
}

interface ManagedQuote {
  items: ManagedServiceItem[];
  total: number;
  margin: number;
}

interface DatabaseProduct {
  id: string;
  name: string;
  category_name: string;
  unit_price: number;
  cost: number;
  setup_fee?: number;
}

interface QuantityReviewStepProps {
  quote: ManagedQuote;
  databaseProducts: DatabaseProduct[];
  onUpdateQuantity: (itemId: string, newQuantity: number) => void;
}

export const QuantityReviewStep: React.FC<QuantityReviewStepProps> = ({
  quote,
  databaseProducts,
  onUpdateQuantity
}) => {
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  const toggleCategory = (categoryName: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryName]: !prev[categoryName]
    }));
  };

  const categorizedItems = quote.items.reduce((acc, item) => {
    const category = item.category || 'Other';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(item);
    return acc;
  }, {} as Record<string, ManagedServiceItem[]>);

  const getCategoryTotals = (items: ManagedServiceItem[]) => {
    return items.reduce((sum, item) => sum + item.total, 0);
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Review and Adjust Quantities</h2>
        <p className="text-muted-foreground">
          Review all line items and adjust quantities as needed before finalizing your quote
        </p>
      </div>

      <div className="space-y-4">
        {Object.entries(categorizedItems).map(([categoryName, items]) => {
          const categoryTotal = getCategoryTotals(items);
          const isExpanded = expandedCategories[categoryName];

          return (
            <Card key={categoryName}>
              <Collapsible open={isExpanded} onOpenChange={() => toggleCategory(categoryName)}>
                <CollapsibleTrigger asChild>
                  <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                        <CardTitle className="text-lg">{categoryName}</CardTitle>
                        <span className="text-sm text-muted-foreground">
                          ({items.length} items)
                        </span>
                      </div>
                      <div className="text-lg font-semibold">
                        {formatCurrency(categoryTotal)}
                      </div>
                    </div>
                  </CardHeader>
                </CollapsibleTrigger>
                
                <CollapsibleContent>
                  <CardContent className="space-y-3">
                    {items.map(item => {
                      const dbProduct = databaseProducts.find(p => p.id === item.id);
                      
                      return (
                        <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex-1">
                            <h4 className="font-medium">{item.name}</h4>
                            <p className="text-sm text-muted-foreground">
                              {formatCurrency(item.unitPrice)} per unit
                              {item.setupFee && ` + ${formatCurrency(item.setupFee)} setup`}
                            </p>
                          </div>
                          
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-muted-foreground">Qty:</span>
                              <Input
                                type="number"
                                min="0"
                                value={item.quantity}
                                onChange={(e) => {
                                  const newQuantity = parseInt(e.target.value) || 0;
                                  onUpdateQuantity(item.id, newQuantity);
                                }}
                                className="w-20 text-center"
                              />
                            </div>
                            
                            <div className="text-right min-w-[100px]">
                              <div className="font-medium">
                                {formatCurrency(item.total)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {item.quantity} × {formatCurrency(item.unitPrice)}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          );
        })}
      </div>

      <Card className="p-4 bg-muted/50">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-semibold">Total Monthly Recurring</h3>
            <p className="text-sm text-muted-foreground">
              {quote.items.length} total items
            </p>
          </div>
          <div className="text-2xl font-bold">
            {formatCurrency(quote.total)}
          </div>
        </div>
      </Card>
    </div>
  );
};