import React, { useEffect, useState } from 'react';
import { ProductPricingManager } from '@/components/ProductPricingManager';
import { SimpleProductPricingManager } from '@/components/SimpleProductPricingManager';
import { PricingCalculator } from '@/components/PricingCalculator';
import WhatIfScenarioBuilder from '@/components/WhatIfScenarioBuilder';
import { QuoteManager } from '@/components/QuoteManager';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QuoteTemplateManager } from '@/components/QuoteTemplateManager';
import { useSearchParams } from 'react-router-dom';
import { PackageDesigner } from '@/components/PackageDesigner';
import { ManagementReport } from '@/components/ManagementReport';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

// Test component to isolate the issue
function TestProductPricingManager() {
  console.log('TestProductPricingManager: Rendering...');
  
  try {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Test Product Pricing Manager</CardTitle>
        </CardHeader>
        <CardContent>
          <p>This is a test to see if the component renders at all.</p>
          <ProductPricingManager />
        </CardContent>
      </Card>
    );
  } catch (error) {
    console.error('TestProductPricingManager: Error rendering:', error);
    return (
      <Card>
        <CardHeader>
          <CardTitle>Error in Product Pricing</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Error: {error?.message || 'Unknown error'}</p>
        </CardContent>
      </Card>
    );
  }
}

export default function AdminPricing() {
  console.log('AdminPricing: Component rendering...');
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('calculator');

  useEffect(() => {
    const tab = searchParams.get('tab');
    console.log('AdminPricing: URL tab parameter:', tab);
    if (tab && ['calculator', 'pricing', 'templates', 'scenarios', 'quotes', 'management-report'].includes(tab)) {
      setActiveTab(tab);
    }
    console.log('AdminPricing: Active tab set to:', activeTab, 'URL tab:', tab);
  }, [searchParams, activeTab]);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Price Management</h1>
        <p className="text-muted-foreground">Manage product pricing, calculate based on discovery counts, and run what-if scenarios</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
<TabsList>
  <TabsTrigger value="calculator">Discovery Calculator</TabsTrigger>
  <TabsTrigger value="pricing">Product Pricing</TabsTrigger>
  <TabsTrigger value="packages">Package Designer</TabsTrigger>
  <TabsTrigger value="templates">Quote Templates</TabsTrigger>
  <TabsTrigger value="scenarios">What-If Scenarios</TabsTrigger>
  <TabsTrigger value="quotes">Quote Management</TabsTrigger>
  <TabsTrigger value="management-report">Management Report</TabsTrigger>
</TabsList>
        
        <TabsContent value="calculator">
          <PricingCalculator />
        </TabsContent>
        
        <TabsContent value="pricing">
          <div className="p-4">
            <h2 className="text-lg font-semibold mb-4">Testing Component Load</h2>
            <p>Checking if simple component loads...</p>
            <div className="mt-4">
              <SimpleProductPricingManager />
            </div>
          </div>
        </TabsContent>
        
        <TabsContent value="templates">
          <QuoteTemplateManager />
        </TabsContent>
        
        <TabsContent value="scenarios">
          <WhatIfScenarioBuilder />
        </TabsContent>

<TabsContent value="quotes">
  <QuoteManager />
</TabsContent>

<TabsContent value="packages">
  <PackageDesigner />
</TabsContent>

<TabsContent value="management-report">
  <ManagementReport />
</TabsContent>
      </Tabs>
    </div>
  );
}