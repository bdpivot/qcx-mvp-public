import React from 'react';
import { ProductPricingManager } from '@/components/ProductPricingManager';
import WhatIfScenarioBuilder from '@/components/WhatIfScenarioBuilder';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function AdminPricing() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Price Management</h1>
        <p className="text-muted-foreground">Manage product pricing and run what-if scenarios</p>
      </div>

      <Tabs defaultValue="pricing" className="w-full">
        <TabsList>
          <TabsTrigger value="pricing">Product Pricing</TabsTrigger>
          <TabsTrigger value="scenarios">What-If Scenarios</TabsTrigger>
        </TabsList>
        
        <TabsContent value="pricing">
          <ProductPricingManager />
        </TabsContent>
        
        <TabsContent value="scenarios">
          <WhatIfScenarioBuilder />
        </TabsContent>
      </Tabs>
    </div>
  );
}