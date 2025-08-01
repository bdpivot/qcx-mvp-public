import React from 'react';
import { ProductPricingManager } from '@/components/ProductPricingManager';
import { PricingCalculator } from '@/components/PricingCalculator';
import WhatIfScenarioBuilder from '@/components/WhatIfScenarioBuilder';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QuoteTemplateManager } from '@/components/QuoteTemplateManager';

export default function AdminPricing() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Price Management</h1>
        <p className="text-muted-foreground">Manage product pricing, calculate based on discovery counts, and run what-if scenarios</p>
      </div>

      <Tabs defaultValue="calculator" className="w-full">
        <TabsList>
          <TabsTrigger value="calculator">Discovery Calculator</TabsTrigger>
          <TabsTrigger value="pricing">Product Pricing</TabsTrigger>
          <TabsTrigger value="templates">Quote Templates</TabsTrigger>
          <TabsTrigger value="scenarios">What-If Scenarios</TabsTrigger>
        </TabsList>
        
        <TabsContent value="calculator">
          <PricingCalculator />
        </TabsContent>
        
        <TabsContent value="pricing">
          <ProductPricingManager />
        </TabsContent>
        
        <TabsContent value="templates">
          <QuoteTemplateManager />
        </TabsContent>
        
        <TabsContent value="scenarios">
          <WhatIfScenarioBuilder />
        </TabsContent>
      </Tabs>
    </div>
  );
}