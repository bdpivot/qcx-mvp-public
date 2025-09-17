import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export function ProductPricingManagerMinimal() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        console.log('Minimal: Starting fetch...');
        setLoading(true);
        setError(null);

        const { data, error } = await supabase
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
          .limit(10);

        console.log('Minimal: Query result:', { data, error });

        if (error) {
          console.error('Minimal: Database error:', error);
          setError(error.message);
          return;
        }

        setProducts(data || []);
        console.log('Minimal: Products set:', data?.length);
      } catch (err) {
        console.error('Minimal: Fetch error:', err);
        setError(err.message || 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  console.log('Minimal: Rendering...', { loading, error, productsCount: products.length });

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Product Pricing Manager</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Loading products...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Product Pricing Manager - Error</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-red-600">Error: {error}</p>
          <Button 
            onClick={() => window.location.reload()} 
            className="mt-4"
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Product Pricing Manager</CardTitle>
      </CardHeader>
      <CardContent>
        <p>Found {products.length} products</p>
        <div className="mt-4 space-y-2">
          {products.slice(0, 5).map((product) => (
            <div key={product.id} className="p-2 border rounded">
              <strong>{product.name}</strong>
              <div className="text-sm text-gray-600">
                Category: {product.product_categories?.name || 'Uncategorized'}
              </div>
              <div className="text-sm">
                Cost: ${product.unit_cost || 0} | Price: ${product.unit_price || 0}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}