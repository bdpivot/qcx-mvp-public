import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export function ProductPricingManagerDebug() {
  const [debugInfo, setDebugInfo] = useState<string[]>([]);
  const [testResults, setTestResults] = useState<any>({});
  const { toast } = useToast();

  const addDebugInfo = (info: string) => {
    console.log('DEBUG:', info);
    setDebugInfo(prev => [...prev, `${new Date().toLocaleTimeString()}: ${info}`]);
  };

  const testDatabaseConnection = async () => {
    try {
      addDebugInfo('Testing basic database connection...');
      
      // Test 1: Basic connection
      const { data: authData, error: authError } = await supabase.auth.getSession();
      addDebugInfo(`Auth session: ${authError ? 'Error: ' + authError.message : 'Connected'}`);
      setTestResults(prev => ({ ...prev, auth: { data: authData, error: authError } }));

      // Test 2: Products table access
      addDebugInfo('Testing products table access...');
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('id, name')
        .limit(5);
      
      addDebugInfo(`Products query: ${productsError ? 'Error: ' + productsError.message : `Success - Found ${productsData?.length || 0} products`}`);
      setTestResults(prev => ({ ...prev, products: { data: productsData, error: productsError } }));

      // Test 3: Product categories table access  
      addDebugInfo('Testing product_categories table access...');
      const { data: categoriesData, error: categoriesError } = await supabase
        .from('product_categories')
        .select('id, name')
        .limit(5);
      
      addDebugInfo(`Categories query: ${categoriesError ? 'Error: ' + categoriesError.message : `Success - Found ${categoriesData?.length || 0} categories`}`);
      setTestResults(prev => ({ ...prev, categories: { data: categoriesData, error: categoriesError } }));

      // Test 4: Join query (the complex one from original component)
      addDebugInfo('Testing join query...');
      const { data: joinData, error: joinError } = await supabase
        .from('products')
        .select(`
          id,
          name,
          unit_price,
          unit_cost,
          category_id,
          is_active,
          new_quote_format,
          product_categories(name)
        `)
        .eq('is_active', true)
        .limit(5);
        
      addDebugInfo(`Join query: ${joinError ? 'Error: ' + joinError.message : `Success - Found ${joinData?.length || 0} products with categories`}`);
      setTestResults(prev => ({ ...prev, join: { data: joinData, error: joinError } }));

    } catch (error) {
      addDebugInfo(`Unexpected error: ${error.message}`);
      console.error('Test error:', error);
    }
  };

  useEffect(() => {
    addDebugInfo('ProductPricingManagerDebug component mounted');
    testDatabaseConnection();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Product Pricing Manager - Debug Mode</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-sm text-muted-foreground mb-2">
            This is a simplified debug version to isolate the issue.
          </p>
          <Button onClick={testDatabaseConnection} size="sm">
            Rerun Database Tests
          </Button>
        </div>

        <div>
          <h3 className="font-semibold mb-2">Debug Log:</h3>
          <div className="bg-muted p-3 rounded-md max-h-40 overflow-y-auto">
            {debugInfo.length === 0 ? (
              <p className="text-sm text-muted-foreground">No debug info yet...</p>
            ) : (
              debugInfo.map((info, index) => (
                <div key={index} className="text-xs font-mono">
                  {info}
                </div>
              ))
            )}
          </div>
        </div>

        {Object.keys(testResults).length > 0 && (
          <div>
            <h3 className="font-semibold mb-2">Test Results:</h3>
            <div className="bg-muted p-3 rounded-md max-h-60 overflow-y-auto">
              <pre className="text-xs font-mono">
                {JSON.stringify(testResults, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}