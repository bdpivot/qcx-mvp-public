import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Plus, Package } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { useToast } from '@/hooks/use-toast';

interface Product {
  id: string;
  name: string;
  unit_price: number;
  unit_cost?: number;
  description?: string;
  category_name: string;
  microsoft_name?: string;
}

interface Category {
  id: string;
  name: string;
}

interface QuoteItem {
  id: string;
  category: string;
  productName: string;
  microsoftName?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  total: number;
  description?: string;
}

interface QuoteProductSelectorProps {
  products: Product[];
  categories: Category[];
  onAddItem: (item: QuoteItem) => void;
}

export const QuoteProductSelector: React.FC<QuoteProductSelectorProps> = ({
  products,
  categories,
  onAddItem
}) => {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [newItem, setNewItem] = useState({
    category: '',
    productName: '',
    microsoftName: '',
    quantity: 1,
    unitPrice: 0,
    description: ''
  });
  const { toast } = useToast();

  const handleCategoryChange = (categoryName: string) => {
    setSelectedCategory(categoryName);
    setSelectedProducts([]);
    setNewItem(prev => ({
      ...prev,
      category: categoryName,
      productName: '',
      microsoftName: '',
      unitPrice: 0,
      description: ''
    }));
  };

  const handleProductSelect = (productId: string) => {
    setSelectedProducts(prev => {
      const isSelected = prev.includes(productId);
      const newSelection = isSelected 
        ? prev.filter(id => id !== productId)
        : [...prev, productId];
      
      // Update newItem with combined product information
      const selectedProductsData = products.filter(p => newSelection.includes(p.id));
      if (selectedProductsData.length > 0) {
        const productNames = selectedProductsData.map(p => p.name).join(', ');
        const microsoftNames = selectedProductsData
          .map(p => p.microsoft_name)
          .filter(Boolean)
          .join(', ');
        const averagePrice = selectedProductsData.reduce((sum, p) => sum + (p.unit_price || 0), 0) / selectedProductsData.length;
        const description = selectedProductsData.map(p => p.description).filter(Boolean).join('; ');

        setNewItem(prev => ({
          ...prev,
          productName: productNames,
          microsoftName: microsoftNames,
          unitPrice: averagePrice,
          description: description
        }));
      } else {
        setNewItem(prev => ({
          ...prev,
          productName: '',
          microsoftName: '',
          unitPrice: 0,
          description: ''
        }));
      }
      
      return newSelection;
    });
  };

  const handleAddItem = () => {
    if (!newItem.category) {
      toast({
        title: "Category Required",
        description: "Please select a category first.",
        variant: "destructive"
      });
      return;
    }

    if (!newItem.productName) {
      toast({
        title: "Product Required",
        description: "Please select or enter a product name.",
        variant: "destructive"
      });
      return;
    }

    if (newItem.quantity <= 0) {
      toast({
        title: "Quantity Required",
        description: "Please enter a valid quantity.",
        variant: "destructive"
      });
      return;
    }

    const item: QuoteItem = {
      id: Math.random().toString(36).substr(2, 9),
      category: newItem.category,
      productName: newItem.productName,
      microsoftName: newItem.microsoftName,
      quantity: newItem.quantity,
      unitPrice: newItem.unitPrice,
      total: newItem.quantity * newItem.unitPrice,
      description: newItem.description
    };

    onAddItem(item);

    // Reset form
    setSelectedProducts([]);
    setNewItem({
      category: selectedCategory,
      productName: '',
      microsoftName: '',
      quantity: 1,
      unitPrice: 0,
      description: ''
    });

    toast({
      title: "Item Added",
      description: `${item.productName} has been added to the quote.`,
    });
  };

  const handleAddCustomItem = () => {
    if (!newItem.category || !newItem.productName) {
      toast({
        title: "Required Fields",
        description: "Please fill in category and product name.",
        variant: "destructive"
      });
      return;
    }

    handleAddItem();
  };

  const filteredProducts = selectedCategory 
    ? products.filter(p => p.category_name === selectedCategory)
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Add Products
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Category Selection */}
        <div className="space-y-2">
          <Label>Select Category</Label>
          <Select value={selectedCategory} onValueChange={handleCategoryChange}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.name}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Product Selection */}
        {selectedCategory && (
          <div className="space-y-3">
            <Label>Select Products</Label>
            <div className="max-h-40 overflow-y-auto space-y-2 border rounded-md p-3">
              {filteredProducts.length === 0 ? (
                <div className="text-sm text-muted-foreground">No products found in this category</div>
              ) : (
                filteredProducts.map((product) => (
                  <div key={product.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={product.id}
                      checked={selectedProducts.includes(product.id)}
                      onCheckedChange={() => handleProductSelect(product.id)}
                    />
                    <label htmlFor={product.id} className="flex-1 text-sm cursor-pointer">
                      <div className="font-medium">{product.name}</div>
                      <div className="text-muted-foreground">
                        {formatCurrency(product.unit_price)}
                        {product.microsoft_name && ` • ${product.microsoft_name}`}
                      </div>
                    </label>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Custom Item Form */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="productName">Product Name</Label>
            <Input
              id="productName"
              value={newItem.productName}
              onChange={(e) => setNewItem(prev => ({ ...prev, productName: e.target.value }))}
              placeholder="Enter product name"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity</Label>
            <Input
              id="quantity"
              type="number"
              value={newItem.quantity}
              onChange={(e) => setNewItem(prev => ({ ...prev, quantity: parseInt(e.target.value) || 1 }))}
              min="1"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="unitPrice">Unit Price</Label>
            <Input
              id="unitPrice"
              type="number"
              value={newItem.unitPrice}
              onChange={(e) => setNewItem(prev => ({ ...prev, unitPrice: parseFloat(e.target.value) || 0 }))}
              step="0.01"
              min="0"
            />
          </div>

          <div className="space-y-2 flex items-end">
            <Button 
              onClick={selectedProducts.length > 0 ? handleAddItem : handleAddCustomItem}
              className="w-full"
              disabled={!newItem.category || !newItem.productName}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Item
            </Button>
          </div>
        </div>

        {/* Selected Products Summary */}
        {selectedProducts.length > 0 && (
          <div className="space-y-2">
            <Label>Selected Products</Label>
            <div className="flex flex-wrap gap-2">
              {selectedProducts.map(productId => {
                const product = products.find(p => p.id === productId);
                return product ? (
                  <Badge key={productId} variant="secondary">
                    {product.name}
                  </Badge>
                ) : null;
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};