import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { sanitizeInput } from '@/lib/security';
import { formatCurrency, formatPercentage } from '@/lib/formatters';
import { Edit, Save, X, DollarSign, Clock, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface Product {
  id: string;
  name: string;
  category_name: string;
  unit_cost: number;
  unit_price: number;
  pricing_model: string;
  provider: string;
  description: string;
  minutes_per_month: number;
  margin_percent: number;
  is_active: boolean;
}

interface ProductPricingManagerProps {
  onMarginUpdate?: (products: Product[]) => void;
  onClose?: () => void;
  onProductUpdate?: (products: Product[]) => void;
}

export function ProductPricingManager({ onMarginUpdate, onClose, onProductUpdate }: ProductPricingManagerProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Partial<Product>>({});
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string>('');
  const { toast } = useToast();

  // Check user role
  useEffect(() => {
    const checkUserRole = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('role')
          .eq('user_id', (await supabase.auth.getUser()).data.user?.id)
          .single();
        
        if (error) throw error;
        setUserRole(data?.role || '');
      } catch (error) {
        console.error('Error checking user role:', error);
      }
    };

    checkUserRole();
  }, []);

  // Fetch products and categories
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        
        // Fetch products with category names
        const { data: productsData, error: productsError } = await supabase
          .from('products')
          .select(`
            id,
            name,
            unit_cost,
            unit_price,
            pricing_model,
            provider,
            description,
            minutes_per_month,
            is_active,
            product_categories!inner(name)
          `)
          .eq('is_active', true)
          .order('name');

        if (productsError) throw productsError;

        // Transform and calculate margins
        const transformedProducts = productsData?.map(p => ({
          id: p.id,
          name: p.name,
          category_name: p.product_categories.name,
          unit_cost: p.unit_cost || 0,
          unit_price: p.unit_price || 0,
          pricing_model: p.pricing_model || '',
          provider: p.provider || '',
          description: p.description || '',
          minutes_per_month: p.minutes_per_month || 0,
          margin_percent: p.unit_price > 0 ? ((p.unit_price - p.unit_cost) / p.unit_price) * 100 : 0,
          is_active: p.is_active
        })) || [];

        setProducts(transformedProducts);

        // Extract unique categories
        const uniqueCategories = [...new Set(transformedProducts.map(p => p.category_name))];
        setCategories(uniqueCategories);

      } catch (error) {
        console.error('Error fetching data:', error);
        toast({
          title: "Error",
          description: "Failed to load pricing data",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [toast]);

  const canEdit = userRole === 'admin' || userRole === 'manager';

  const handleEdit = (product: Product) => {
    if (!canEdit) return;
    setEditingId(product.id);
    setEditingProduct({
      unit_cost: product.unit_cost,
      unit_price: product.unit_price,
      description: product.description,
      minutes_per_month: product.minutes_per_month
    });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditingProduct({});
  };

  const handleSave = async (productId: string) => {
    if (!canEdit) return;

    try {
      const updates = {
        unit_cost: Number(editingProduct.unit_cost || 0),
        unit_price: Number(editingProduct.unit_price || 0),
        description: sanitizeInput(editingProduct.description || ''),
        minutes_per_month: Number(editingProduct.minutes_per_month || 0)
      };

      const { error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', productId);

      if (error) throw error;

      // Update local state
      setProducts(prev => prev.map(p => 
        p.id === productId 
          ? {
              ...p,
              ...updates,
              margin_percent: updates.unit_price > 0 ? ((updates.unit_price - updates.unit_cost) / updates.unit_price) * 100 : 0
            }
          : p
      ));

      setEditingId(null);
      setEditingProduct({});

      toast({
        title: "Success",
        description: "Product updated successfully",
      });

      // Notify parent components
      if (onProductUpdate) {
        const updatedProducts = products.map(p => 
          p.id === productId 
            ? {
                ...p,
                ...updates,
                margin_percent: updates.unit_price > 0 ? ((updates.unit_price - updates.unit_cost) / updates.unit_price) * 100 : 0
              }
            : p
        );
        onProductUpdate(updatedProducts);
      }

    } catch (error) {
      console.error('Error updating product:', error);
      toast({
        title: "Error",
        description: "Failed to update product",
        variant: "destructive",
      });
    }
  };

  const filteredProducts = products.filter(product => {
    const matchesCategory = categoryFilter === 'all' || product.category_name === categoryFilter;
    const matchesProvider = providerFilter === 'all' || product.provider === providerFilter;
    return matchesCategory && matchesProvider;
  });

  const providers = [...new Set(products.map(p => p.provider).filter(Boolean))];

  const getTotals = () => {
    const activeProducts = filteredProducts.filter(p => p.is_active);
    const totalMargin = activeProducts.reduce((sum, p) => sum + ((p.unit_price - p.unit_cost) * 1), 0);
    const totalRevenue = activeProducts.reduce((sum, p) => sum + (p.unit_price * 1), 0);
    const avgMargin = totalRevenue > 0 ? (totalMargin / totalRevenue) * 100 : 0;
    
    return {
      count: activeProducts.length,
      avgMargin,
      totalMonthlyEffort: activeProducts.reduce((sum, p) => sum + p.minutes_per_month, 0)
    };
  };

  const totals = getTotals();

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="text-muted-foreground">Loading pricing data...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <Card className="bg-gradient-to-r from-card to-card/80">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            Product Pricing Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 bg-gradient-to-br from-primary/10 to-transparent rounded-lg">
              <div className="text-2xl font-bold text-primary">{totals.count}</div>
              <div className="text-sm text-muted-foreground">Active Products</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-success/10 to-transparent rounded-lg">
              <div className="text-2xl font-bold text-success">{formatPercentage(totals.avgMargin)}</div>
              <div className="text-sm text-muted-foreground">Average Margin</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-info/10 to-transparent rounded-lg">
              <div className="flex items-center justify-center gap-1">
                <Clock className="h-4 w-4" />
                <span className="text-2xl font-bold text-info">{Math.round(totals.totalMonthlyEffort / 60)}</span>
              </div>
              <div className="text-sm text-muted-foreground">Total Hours/Month</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label htmlFor="category-filter">Category</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(category => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label htmlFor="provider-filter">Provider</Label>
              <Select value={providerFilter} onValueChange={setProviderFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Providers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Providers</SelectItem>
                  {providers.map(provider => (
                    <SelectItem key={provider} value={provider}>
                      {provider}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Products Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Pricing Model</TableHead>
                <TableHead className="text-right">Our Cost</TableHead>
                <TableHead className="text-right">Customer Price</TableHead>
                <TableHead className="text-right">Margin</TableHead>
                <TableHead className="text-center">Hours/Month</TableHead>
                <TableHead>Description</TableHead>
                {canEdit && <TableHead className="text-center">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => (
                <TableRow key={product.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{product.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{product.category_name}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={product.provider === 'Microsoft' ? 'default' : 'secondary'}>
                      {product.provider}
                    </Badge>
                  </TableCell>
                  <TableCell>{product.pricing_model}</TableCell>
                  
                  {/* Editable Cost */}
                  <TableCell className="text-right">
                    {editingId === product.id ? (
                      <Input
                        type="number"
                        step="0.01"
                        value={editingProduct.unit_cost || ''}
                        onChange={(e) => setEditingProduct(prev => ({ ...prev, unit_cost: parseFloat(e.target.value) || 0 }))}
                        className="w-20 text-right"
                      />
                    ) : (
                      formatCurrency(product.unit_cost)
                    )}
                  </TableCell>

                  {/* Editable Price */}
                  <TableCell className="text-right">
                    {editingId === product.id ? (
                      <Input
                        type="number"
                        step="0.01"
                        value={editingProduct.unit_price || ''}
                        onChange={(e) => setEditingProduct(prev => ({ ...prev, unit_price: parseFloat(e.target.value) || 0 }))}
                        className="w-20 text-right"
                      />
                    ) : (
                      formatCurrency(product.unit_price)
                    )}
                  </TableCell>

                  <TableCell className="text-right">
                    <Badge variant={product.margin_percent > 50 ? 'default' : product.margin_percent > 25 ? 'secondary' : 'destructive'}>
                      {formatPercentage(product.margin_percent)}
                    </Badge>
                  </TableCell>

                  {/* Editable Minutes */}
                  <TableCell className="text-center">
                    {editingId === product.id ? (
                      <Input
                        type="number"
                        value={editingProduct.minutes_per_month || ''}
                        onChange={(e) => setEditingProduct(prev => ({ ...prev, minutes_per_month: parseInt(e.target.value) || 0 }))}
                        className="w-16 text-center"
                      />
                    ) : (
                      <div className="flex items-center justify-center gap-1">
                        <Clock className="h-3 w-3" />
                        {Math.round(product.minutes_per_month / 60 * 10) / 10}h
                      </div>
                    )}
                  </TableCell>

                  {/* Editable Description */}
                  <TableCell className="max-w-xs">
                    {editingId === product.id ? (
                      <Textarea
                        value={editingProduct.description || ''}
                        onChange={(e) => setEditingProduct(prev => ({ ...prev, description: e.target.value }))}
                        className="min-h-[60px]"
                        rows={2}
                      />
                    ) : (
                      <div className="text-sm text-muted-foreground truncate" title={product.description}>
                        {product.description || 'No description'}
                      </div>
                    )}
                  </TableCell>

                  {/* Actions */}
                  {canEdit && (
                    <TableCell className="text-center">
                      {editingId === product.id ? (
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSave(product.id)}
                            className="h-8 w-8 p-0"
                          >
                            <Save className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleCancel}
                            className="h-8 w-8 p-0"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(product)}
                          className="h-8 w-8 p-0"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {!canEdit && (
        <div className="text-center p-4 bg-muted/20 rounded-lg">
          <p className="text-sm text-muted-foreground">
            <Users className="h-4 w-4 inline mr-1" />
            Only managers and admins can edit pricing data
          </p>
        </div>
      )}
    </div>
  );
}