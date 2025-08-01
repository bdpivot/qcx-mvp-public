import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { sanitizeInput, validateNumericInput } from '@/lib/security';
import { formatCurrency, formatPercentage } from '@/lib/formatters';
import { Edit, Save, Plus, Trash2, Calculator } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface ProductPricing {
  id: string;
  category: string;
  productName: string;
  ourCost: number;
  customerPrice: number;
  margin: number;
  isActive: boolean;
}

interface ProductPricingManagerProps {
  onMarginUpdate?: (productId: string, margin: number) => void;
}

export function ProductPricingManager({ onMarginUpdate }: ProductPricingManagerProps) {
  const [products, setProducts] = useState<ProductPricing[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [newProduct, setNewProduct] = useState<Partial<ProductPricing>>({
    category: '',
    productName: '',
    ourCost: 0,
    customerPrice: 0,
    isActive: true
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

  // Calculate gross margin total
  const getGrossMarginTotal = (): number => {
    return products
      .filter(p => p.isActive)
      .reduce((total, product) => total + (product.customerPrice - product.ourCost), 0);
  };

  const handleEdit = (id: string) => {
    setEditingId(id);
  };

  const handleSave = (product: ProductPricing) => {
    const updatedProducts = products.map(p => 
      p.id === product.id ? { 
        ...product, 
        margin: calculateMargin(product.ourCost, product.customerPrice)
      } : p
    );
    setProducts(updatedProducts);
    setEditingId(null);
    
    // Save to localStorage
    localStorage.setItem('productPricing', JSON.stringify(updatedProducts));
    
    // Notify parent component of margin update
    onMarginUpdate?.(product.id, calculateMargin(product.ourCost, product.customerPrice));
    
    toast({
      title: "Product Updated",
      description: `${product.productName} pricing has been updated.`,
    });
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

  const handleAddProduct = () => {
    if (!newProduct.productName || !newProduct.category) {
      toast({
        title: "Missing Information",
        description: "Please fill in product name and category.",
        variant: "destructive"
      });
      return;
    }

    const product: ProductPricing = {
      id: Date.now().toString(),
      category: sanitizeInput(newProduct.category || ''),
      productName: sanitizeInput(newProduct.productName || ''),
      ourCost: newProduct.ourCost || 0,
      customerPrice: newProduct.customerPrice || 0,
      margin: calculateMargin(newProduct.ourCost || 0, newProduct.customerPrice || 0),
      isActive: newProduct.isActive ?? true
    };

    setProducts([...products, product]);
    setNewProduct({
      category: '',
      productName: '',
      ourCost: 0,
      customerPrice: 0,
      isActive: true
    });
    setShowAddForm(false);

    // Save to localStorage
    localStorage.setItem('productPricing', JSON.stringify([...products, product]));

    toast({
      title: "Product Added",
      description: `${product.productName} has been added to the pricing list.`,
    });
  };

  const handleDelete = (id: string) => {
    const updatedProducts = products.filter(p => p.id !== id);
    setProducts(updatedProducts);
    localStorage.setItem('productPricing', JSON.stringify(updatedProducts));
    
    toast({
      title: "Product Deleted",
      description: "Product has been removed from the pricing list.",
    });
  };

  // Load saved pricing from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('productPricing');
    if (saved) {
      try {
        setProducts(JSON.parse(saved));
      } catch (error) {
        console.error('Error loading saved pricing:', error);
        // Load default products if no saved data
        loadDefaultProducts();
      }
    } else {
      // Load default products on first use
      loadDefaultProducts();
    }
  }, []);

  const loadDefaultProducts = () => {
    const defaultProducts = [
      {
        id: '1',
        category: 'Managed Services',
        productName: 'NOAH Complete Care',
        ourCost: 75,
        customerPrice: 125,
        margin: 40,
        isActive: true
      },
      {
        id: '2',
        category: 'Microsoft Licenses',
        productName: 'Office 365 Business Premium',
        ourCost: 18,
        customerPrice: 22,
        margin: 18.18,
        isActive: true
      },
      {
        id: '3',
        category: 'Hardware',
        productName: 'Firewall - SonicWall TZ370',
        ourCost: 180,
        customerPrice: 275,
        margin: 34.55,
        isActive: true
      },
      {
        id: '4',
        category: 'Cloud Services',
        productName: 'Microsoft Defender Business',
        ourCost: 2.5,
        customerPrice: 3,
        margin: 16.67,
        isActive: true
      }
    ];
    setProducts(defaultProducts);
    localStorage.setItem('productPricing', JSON.stringify(defaultProducts));
  };

  const bulkImport = async (csvData: string) => {
    // Parse CSV and sync with database
    const lines = csvData.trim().split('\n');
    if (lines.length < 2) {
      toast({
        title: "Import Error",
        description: "CSV file must have at least one data row.",
        variant: "destructive",
      });
      return;
    }

    const newProducts: ProductPricing[] = [];

    try {
      // Get existing categories
      const { data: existingCategories } = await supabase
        .from('product_categories')
        .select('id, name');
      
      const categoryMap = new Map();
      existingCategories?.forEach(cat => categoryMap.set(cat.name, cat.id));

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        if (values.length >= 4 && values[1]) { // Ensure product name exists
          const categoryName = values[0] || 'General';
          
          // Create category if it doesn't exist
          let categoryId = categoryMap.get(categoryName);
          if (!categoryId) {
            const { data: newCategory } = await supabase
              .from('product_categories')
              .insert({ name: categoryName, description: `Imported category: ${categoryName}` })
              .select('id')
              .single();
            if (newCategory) {
              categoryId = newCategory.id;
              categoryMap.set(categoryName, categoryId);
            }
          }

          // Insert product into database
          const unitCost = parseFloat(values[2]) || 0;
          const unitPrice = parseFloat(values[3]) || 0;
          
          const { data: newProduct } = await supabase
            .from('products')
            .insert({
              name: values[1],
              category_id: categoryId,
              unit_cost: unitCost,
              unit_price: unitPrice,
              description: `Imported product: ${values[1]}`,
              is_active: true
            })
            .select('*')
            .single();

          if (newProduct) {
            newProducts.push({
              id: newProduct.id,
              category: categoryName,
              productName: newProduct.name,
              ourCost: unitCost,
              customerPrice: unitPrice,
              margin: calculateMargin(unitCost, unitPrice),
              isActive: true
            });
          }
        }
      }

      if (newProducts.length > 0) {
        const updatedProducts = [...products, ...newProducts];
        setProducts(updatedProducts);
        localStorage.setItem('productPricing', JSON.stringify(updatedProducts));
        toast({
          title: "Products Imported",
          description: `Successfully imported ${newProducts.length} products to database. Refresh the quote page to see them.`,
        });
      }
    } catch (error) {
      console.error('Import error:', error);
      toast({
        title: "Import Error",
        description: "Failed to import products to database.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5" />
          Product Pricing Management
        </CardTitle>
        <CardDescription>
          Manage product costs, pricing, and margins. Changes affect quote calculations.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{products.filter(p => p.isActive).length}</div>
              <p className="text-xs text-muted-foreground">Active Products</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{formatPercentage(
                products.filter(p => p.isActive).reduce((sum, p) => sum + p.margin, 0) / 
                Math.max(products.filter(p => p.isActive).length, 1)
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

        {/* Bulk Operations */}
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => {
              const csvTemplate = "Category,Product Name,Our Cost,Customer Price\nManaged Services,Example Service,50,80\n";
              const blob = new Blob([csvTemplate], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'product_template.csv';
              a.click();
            }}
          >
            Download CSV Template
          </Button>
          <input
            type="file"
            accept=".csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                  const csvData = event.target?.result as string;
                  bulkImport(csvData);
                };
                reader.readAsText(file);
              }
            }}
            style={{ display: 'none' }}
            id="csv-upload"
          />
          <Button 
            variant="outline" 
            onClick={() => document.getElementById('csv-upload')?.click()}
          >
            Import CSV
          </Button>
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
                  <Input
                    id="new-category"
                    value={newProduct.category || ''}
                    onChange={(e) => setNewProduct({...newProduct, category: e.target.value})}
                    placeholder="e.g., Managed Services"
                  />
                </div>
                <div>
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
                  <TableHead>Category</TableHead>
                  <TableHead>Product Name</TableHead>
                  <TableHead>Our Cost</TableHead>
                  <TableHead>Customer Price</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      {editingId === product.id ? (
                        <Input
                          value={product.category}
                          onChange={(e) => handleFieldUpdate(product.id, 'category', e.target.value)}
                          className="w-full"
                        />
                      ) : (
                        <Badge variant="outline">{product.category}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {editingId === product.id ? (
                        <Input
                          value={product.productName}
                          onChange={(e) => handleFieldUpdate(product.id, 'productName', e.target.value)}
                          className="w-full"
                        />
                      ) : (
                        <span className="font-medium">{product.productName}</span>
                      )}
                    </TableCell>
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
                      {editingId === product.id ? (
                        <Input
                          type="number"
                          step="0.01"
                          value={product.margin.toFixed(2)}
                          onChange={(e) => handleFieldUpdate(product.id, 'margin', parseFloat(e.target.value) || 0)}
                          className="w-20"
                        />
                      ) : (
                        <span className={product.margin < 20 ? 'text-red-600' : product.margin > 40 ? 'text-green-600' : ''}>
                          {formatPercentage(product.margin)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.isActive ? 'default' : 'secondary'}>
                        {product.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {editingId === product.id ? (
                          <Button
                            size="sm"
                            onClick={() => handleSave(product)}
                            className="h-8 w-8 p-0"
                          >
                            <Save className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEdit(product.id)}
                            className="h-8 w-8 p-0"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(product.id)}
                          className="h-8 w-8 p-0 text-red-600"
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
}