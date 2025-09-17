import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { sanitizeInput, validateNumericInput } from '@/lib/security';
import { formatCurrency, formatPercentage } from '@/lib/formatters';
import { Edit, Save, Plus, Trash2, Calculator, Filter } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface ProductPricing {
  id: string;
  category: string;
  categoryId: string;
  productName: string;
  ourCost: number;
  customerPrice: number;
  margin: number;
  isActive: boolean;
  newQuoteFormat: string | null;
}

interface ProductPricingManagerProps {
  onMarginUpdate?: (productId: string, margin: number) => void;
  onClose?: () => void;
  onProductsUpdated?: () => void;
}

export function ProductPricingManager({ onMarginUpdate, onClose, onProductsUpdated }: ProductPricingManagerProps) {
  console.log('ProductPricingManager: Component rendering...');
  const [products, setProducts] = useState<ProductPricing[]>([]);
  const [categories, setCategories] = useState<Array<{id: string, name: string}>>([]);
  const [quoteFormats, setQuoteFormats] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [quoteFormatFilter, setQuoteFormatFilter] = useState<string>('');
  const [newProduct, setNewProduct] = useState<Partial<ProductPricing>>({
    category: '',
    categoryId: '',
    productName: '',
    ourCost: 0,
    customerPrice: 0,
    isActive: true,
    newQuoteFormat: ''
  });
  const [showAddForm, setShowAddForm] = useState(false);
  const { toast } = useToast();

  // Calculate margin based on cost and price
  const calculateMargin = (cost: number, price: number): number => {
    if (price === 0) return 0;
    return ((price - cost) / price) * 100;
  };

  // Calculate customer price based on cost and desired margin
  const calculatePrice = (cost: number, margin: number): number => {
    if (margin >= 100) return cost;
    return cost / (1 - margin / 100);
  };

  // Filter products based on selected filters
  const filteredProducts = products.filter(product => {
    const matchesCategory = !categoryFilter || product.category === categoryFilter;
    const matchesQuoteFormat = !quoteFormatFilter || product.newQuoteFormat === quoteFormatFilter;
    return matchesCategory && matchesQuoteFormat;
  });

  // Calculate gross margin total for filtered products
  const getGrossMarginTotal = (): number => {
    return filteredProducts
      .filter(p => p.isActive)
      .reduce((total, product) => total + (product.customerPrice - product.ourCost), 0);
  };

  const handleEdit = (id: string) => {
    setEditingId(id);
  };

  const handleSave = async (product: ProductPricing) => {
    try {
      const { error } = await supabase
        .from('products')
        .update({
          unit_cost: product.ourCost,
          unit_price: product.customerPrice,
          category_id: product.categoryId,
          new_quote_format: product.newQuoteFormat
        })
        .eq('id', product.id);

      if (error) throw error;

      // Update local state
      const updatedProducts = products.map(p => 
        p.id === product.id ? { 
          ...product, 
          margin: calculateMargin(product.ourCost, product.customerPrice)
        } : p
      );
      setProducts(updatedProducts);
      setEditingId(null);
      
      // Notify parent component of margin update
      onMarginUpdate?.(product.id, calculateMargin(product.ourCost, product.customerPrice));
      
      // Notify parent of products update
      onProductsUpdated?.();
      
      toast({
        title: "Product Updated",
        description: `${product.productName} pricing has been updated.`,
      });
    } catch (error) {
      console.error('Error updating product:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update product pricing.",
        variant: "destructive",
      });
    }
  };

  const handleFieldUpdate = (id: string, field: keyof ProductPricing, value: any) => {
    setProducts(prev => prev.map(p => {
      if (p.id === id) {
        const updated = { ...p, [field]: value };
        
        // Recalculate margin if cost or price changed
        if (field === 'ourCost' || field === 'customerPrice') {
          updated.margin = calculateMargin(updated.ourCost, updated.customerPrice);
        }
        
        // Recalculate price if margin changed
        if (field === 'margin') {
          updated.customerPrice = calculatePrice(updated.ourCost, updated.margin);
        }
        
        return updated;
      }
      return p;
    }));
  };

  const handleAddProduct = async () => {
    if (!newProduct.categoryId || !newProduct.productName || !newProduct.newQuoteFormat) {
      toast({
        title: "Validation Error",
        description: "Please select a category, quote format, and enter a product name.",
        variant: "destructive",
      });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .insert({
          name: sanitizeInput(newProduct.productName || ''),
          category_id: newProduct.categoryId,
          unit_cost: validateNumericInput(newProduct.ourCost || 0),
          unit_price: validateNumericInput(newProduct.customerPrice || 0),
          new_quote_format: newProduct.newQuoteFormat,
          is_active: true
        })
        .select()
        .single();

      if (error) throw error;

      // Refresh products list
      await fetchProducts();
      
      // Notify parent component
      onProductsUpdated?.();
      
      // Reset form
      setNewProduct({
        category: '',
        categoryId: '',
        productName: '',
        ourCost: 0,
        customerPrice: 0,
        isActive: true,
        newQuoteFormat: ''
      });
      setShowAddForm(false);
      
      toast({
        title: "Product Added",
        description: `${newProduct.productName} has been added to the pricing list.`,
      });
    } catch (error) {
      console.error('Error adding product:', error);
      toast({
        title: "Add Failed",
        description: "Failed to add new product.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from('products')
        .update({ is_active: false })
        .eq('id', id);

      if (error) throw error;

      // Update local state
      const updatedProducts = products.filter(p => p.id !== id);
      setProducts(updatedProducts);
      
      toast({
        title: "Product Deleted",
        description: "Product has been removed from the pricing list.",
      });
    } catch (error) {
      console.error('Error deleting product:', error);
      toast({
        title: "Delete Failed",
        description: "Failed to delete product.",
        variant: "destructive",
      });
    }
  };

  // Fetch products from Supabase
  const fetchProducts = async () => {
    try {
      console.log('ProductPricingManager: Fetching products...');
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
        .order('name');

      console.log('ProductPricingManager: Query result:', { data, error, count: data?.length });

      if (error) {
        console.error('ProductPricingManager: Database error:', error);
        throw error;
      }

      // Handle case where products don't have categories
      const formattedProducts: ProductPricing[] = data?.map(product => ({
        id: product.id,
        productName: product.name,
        category: product.product_categories?.name || 'Uncategorized',
        categoryId: product.category_id || '',
        ourCost: Number(product.unit_cost || 0),
        customerPrice: Number(product.unit_price || 0),
        margin: calculateMargin(Number(product.unit_cost || 0), Number(product.unit_price || 0)),
        isActive: product.is_active,
        newQuoteFormat: product.new_quote_format
      })) || [];

      console.log('ProductPricingManager: Formatted products:', formattedProducts.length);
      setProducts(formattedProducts);

      // Extract unique quote formats
      const uniqueFormats = [...new Set(formattedProducts.map(p => p.newQuoteFormat).filter(Boolean))];
      console.log('ProductPricingManager: Quote formats:', uniqueFormats);
      setQuoteFormats(uniqueFormats);
    } catch (error) {
      console.error('ProductPricingManager: Failed to fetch products:', error);
      toast({
        title: "Load Failed",
        description: "Failed to load products from database.",
        variant: "destructive",
      });
    }
  };

  // Fetch categories from Supabase
  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('product_categories')
        .select('id, name')
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;

      setCategories(data || []);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  // Load data on mount
  useEffect(() => {
    console.log('ProductPricingManager: useEffect triggered');
    fetchProducts();
    fetchCategories();
  }, []);

  console.log('ProductPricingManager: About to render, products count:', products.length);

  try {
    return (
      <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Product Pricing Management
            </CardTitle>
            <CardDescription>
              Manage product costs, pricing, and margins. Changes affect quote calculations.
            </CardDescription>
          </div>
          {onClose && (
            <Button onClick={onClose} variant="outline" size="sm">
              Close
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{filteredProducts.filter(p => p.isActive).length}</div>
              <p className="text-xs text-muted-foreground">Active Products</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{formatPercentage(
                filteredProducts.filter(p => p.isActive).reduce((sum, p) => sum + p.margin, 0) / 
                Math.max(filteredProducts.filter(p => p.isActive).length, 1)
              )}</div>
              <p className="text-xs text-muted-foreground">Average Margin</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{formatCurrency(getGrossMarginTotal())}</div>
              <p className="text-xs text-muted-foreground">Total Gross Margin</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex gap-4 mb-6">
          <div className="flex-1">
            <Label htmlFor="category-filter">Filter by Category</Label>
            <Select
              value={categoryFilter || undefined}
              onValueChange={setCategoryFilter}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Categories</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.name}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <Label htmlFor="quote-format-filter">Filter by Quote Format</Label>
            <Select
              value={quoteFormatFilter || undefined}
              onValueChange={setQuoteFormatFilter}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Quote Formats" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Quote Formats</SelectItem>
                {quoteFormats.map((format) => (
                  <SelectItem key={format} value={format}>
                    {format}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Add Product Form */}
        {showAddForm && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Add New Product</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="new-category">Category</Label>
                  <Select
                    value={newProduct.categoryId || undefined}
                    onValueChange={(value) => {
                      const selectedCategory = categories.find(c => c.id === value);
                      setNewProduct({
                        ...newProduct, 
                        categoryId: value,
                        category: selectedCategory?.name || ''
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="new-quote-format">Quote Format</Label>
                  <Select
                    value={newProduct.newQuoteFormat || undefined}
                    onValueChange={(value) => setNewProduct({...newProduct, newQuoteFormat: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select quote format" />
                    </SelectTrigger>
                    <SelectContent>
                      {quoteFormats.map((format) => (
                        <SelectItem key={format} value={format}>
                          {format}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="new-product-name">Product Name</Label>
                  <Input
                    id="new-product-name"
                    value={newProduct.productName || ''}
                    onChange={(e) => setNewProduct({...newProduct, productName: e.target.value})}
                    placeholder="e.g., NOAH Complete Care"
                  />
                </div>
                <div>
                  <Label htmlFor="new-our-cost">Our Cost ($)</Label>
                  <Input
                    id="new-our-cost"
                    type="number"
                    step="0.01"
                    value={newProduct.ourCost || ''}
                    onChange={(e) => setNewProduct({...newProduct, ourCost: parseFloat(e.target.value) || 0})}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <Label htmlFor="new-customer-price">Customer Price ($)</Label>
                  <Input
                    id="new-customer-price"
                    type="number"
                    step="0.01"
                    value={newProduct.customerPrice || ''}
                    onChange={(e) => setNewProduct({...newProduct, customerPrice: parseFloat(e.target.value) || 0})}
                    placeholder="0.00"
                  />
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <Button onClick={handleAddProduct}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Product
                </Button>
                <Button variant="outline" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Products Table */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Product Pricing</h3>
            <Button onClick={() => setShowAddForm(true)} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Product
            </Button>
          </div>

          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quote Format</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Product Name</TableHead>
                  <TableHead>Our Cost</TableHead>
                  <TableHead>Customer Price</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      {editingId === product.id ? (
                        <Select
                          value={product.newQuoteFormat || undefined}
                          onValueChange={(value) => handleFieldUpdate(product.id, 'newQuoteFormat', value)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {quoteFormats.map((format) => (
                              <SelectItem key={format} value={format}>
                                {format}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="outline">{product.newQuoteFormat || 'Not Set'}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{product.category}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">{product.productName}</TableCell>
                    <TableCell>
                      {editingId === product.id ? (
                        <Input
                          type="number"
                          step="0.01"
                          value={product.ourCost}
                          onChange={(e) => handleFieldUpdate(product.id, 'ourCost', parseFloat(e.target.value) || 0)}
                          className="w-24"
                        />
                      ) : (
                        formatCurrency(product.ourCost)
                      )}
                    </TableCell>
                    <TableCell>
                      {editingId === product.id ? (
                        <Input
                          type="number"
                          step="0.01"
                          value={product.customerPrice}
                          onChange={(e) => handleFieldUpdate(product.id, 'customerPrice', parseFloat(e.target.value) || 0)}
                          className="w-24"
                        />
                      ) : (
                        formatCurrency(product.customerPrice)
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.margin > 30 ? "default" : product.margin > 15 ? "secondary" : "destructive"}>
                        {formatPercentage(product.margin)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {editingId === product.id ? (
                          <Button
                            size="sm"
                            onClick={() => handleSave(product)}
                          >
                            <Save className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEdit(product.id)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(product.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
    );
  } catch (error) {
    console.error('ProductPricingManager: Render error:', error);
    return (
      <Card>
        <CardHeader>
          <CardTitle>Product Pricing Error</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Error loading component: {error?.message || 'Unknown error'}</p>
        </CardContent>
      </Card>
    );
  }
}