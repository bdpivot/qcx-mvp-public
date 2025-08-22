import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight, List, Grid } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { getDisplayName, groupItemsByCategory, getCategoryTotals, loadDetailLevelPreference, saveDetailLevelPreference } from '@/lib/quoteDisplayUtils';
import type { ManagedServiceItem, ManagedQuote, DatabaseProduct } from '@/types/managedServices';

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
  const [showDetailLevel, setShowDetailLevel] = useState(loadDetailLevelPreference());

  const toggleDetailLevel = () => {
    const newDetailLevel = !showDetailLevel;
    setShowDetailLevel(newDetailLevel);
    saveDetailLevelPreference(newDetailLevel);
  };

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

  const getCategoryDisplayTotals = (items: ManagedServiceItem[]) => {
    return items.reduce((sum, item) => sum + item.total, 0);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Review Quantities</h3>
          <p className="text-sm text-muted-foreground">
            Adjust quantities for each service category
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={toggleDetailLevel}
          className="flex items-center gap-2"
        >
          {showDetailLevel ? <List className="h-4 w-4" /> : <Grid className="h-4 w-4" />}
          {showDetailLevel ? 'Summary' : 'Detail'}
        </Button>
      </div>

      <div className="space-y-4">
        {Object.entries(categorizedItems).map(([categoryName, items]) => {
          const categoryTotal = getCategoryDisplayTotals(items);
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