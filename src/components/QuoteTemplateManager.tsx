import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Plus, Edit, Trash2, Package, Users, Building } from 'lucide-react';

interface QuoteTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  is_active: boolean;
  default_values: any;
  template_items: any;
  created_at: string;
}

interface Product {
  id: string;
  name: string;
  category_id: string;
  category_name: string;
  unit_price: number;
  unit_cost: number;
  description: string;
}

export function QuoteTemplateManager() {
  const [templates, setTemplates] = useState<QuoteTemplate[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<QuoteTemplate | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'general',
    is_active: true,
    default_values: {
      users: 50,
      mailboxes: 50,
      devices: 50,
      sites: 1,
      lightUserPercent: 25
    },
    template_items: [] as any[]
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchTemplates();
    fetchProducts();
  }, []);

  const fetchTemplates = async () => {
    try {
      const { data, error } = await supabase
        .from('quote_templates')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTemplates((data || []) as QuoteTemplate[]);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch quote templates",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from('products')
        .select(`
          id,
          name,
          unit_price,
          unit_cost,
          description,
          category_id,
          product_categories(name)
        `)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      
      const formattedProducts = data?.map(product => ({
        ...product,
        category_name: product.product_categories?.name || 'Unknown'
      })) || [];
      
      setProducts(formattedProducts);
    } catch (error) {
      console.error('Failed to fetch products:', error);
      toast({
        title: "Error",
        description: "Failed to fetch products",
        variant: "destructive",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingTemplate) {
        const { error } = await supabase
          .from('quote_templates')
          .update({
            name: formData.name,
            description: formData.description,
            category: formData.category,
            is_active: formData.is_active,
            default_values: formData.default_values,
            template_items: formData.template_items
          })
          .eq('id', editingTemplate.id);

        if (error) throw error;

        toast({
          title: "Success",
          description: "Quote template updated successfully",
        });
      } else {
        const { error } = await supabase
          .from('quote_templates')
          .insert({
            name: formData.name,
            description: formData.description,
            category: formData.category,
            is_active: formData.is_active,
            default_values: formData.default_values,
            template_items: formData.template_items
          });

        if (error) throw error;

        toast({
          title: "Success",
          description: "Quote template created successfully",
        });
      }

      resetForm();
      fetchTemplates();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save quote template",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (template: QuoteTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description,
      category: template.category,
      is_active: template.is_active,
      default_values: template.default_values || {
        users: 50,
        mailboxes: 50,
        devices: 50,
        sites: 1,
        lightUserPercent: 25
      },
      template_items: template.template_items || []
    });
    setIsCreating(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;

    try {
      const { error } = await supabase
        .from('quote_templates')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Quote template deleted successfully",
      });

      fetchTemplates();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete quote template",
        variant: "destructive",
      });
    }
  };

  const addTemplateItem = () => {
    setFormData(prev => ({
      ...prev,
      template_items: [
        ...prev.template_items,
        {
          category: '',
          productName: '',
          quantity: 1,
          unitPrice: 0,
          unitCost: 0,
          description: ''
        }
      ]
    }));
  };

  const updateTemplateItem = (index: number, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      template_items: prev.template_items.map((item, i) => 
        i === index ? { ...item, [field]: value } : item
      )
    }));
  };

  const removeTemplateItem = (index: number) => {
    setFormData(prev => ({
      ...prev,
      template_items: prev.template_items.filter((_, i) => i !== index)
    }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      category: 'general',
      is_active: true,
      default_values: {
        users: 50,
        mailboxes: 50,
        devices: 50,
        sites: 1,
        lightUserPercent: 25
      },
      template_items: []
    });
    setEditingTemplate(null);
    setIsCreating(false);
  };

  const loadProductData = (index: number, productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      updateTemplateItem(index, 'productName', product.name);
      updateTemplateItem(index, 'category', product.category_name);
      updateTemplateItem(index, 'unitPrice', product.unit_price);
      updateTemplateItem(index, 'unitCost', product.unit_cost);
      updateTemplateItem(index, 'description', product.description);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Quote Templates</h2>
          <p className="text-muted-foreground">Manage quote templates with pre-configured products and settings</p>
        </div>
        <Button onClick={() => setIsCreating(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Template
        </Button>
      </div>

      {isCreating && (
        <Card>
          <CardHeader>
            <CardTitle>{editingTemplate ? 'Edit Template' : 'Create New Template'}</CardTitle>
            <CardDescription>
              {editingTemplate ? 'Update the template details and items' : 'Set up a new quote template with default values and products'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Template Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Select value={formData.category} onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General</SelectItem>
                      <SelectItem value="small-business">Small Business</SelectItem>
                      <SelectItem value="enterprise">Enterprise</SelectItem>
                      <SelectItem value="managed-services">Managed Services</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows={2}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                />
                <Label htmlFor="is_active">Active</Label>
              </div>

              <div>
                <Label className="text-base font-medium">Default Values</Label>
                <div className="grid grid-cols-3 gap-4 mt-2">
                  <div>
                    <Label htmlFor="users">Users</Label>
                    <Input
                      id="users"
                      type="number"
                      value={formData.default_values.users}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        default_values: { ...prev.default_values, users: parseInt(e.target.value) || 0 }
                      }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="devices">Devices</Label>
                    <Input
                      id="devices"
                      type="number"
                      value={formData.default_values.devices}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        default_values: { ...prev.default_values, devices: parseInt(e.target.value) || 0 }
                      }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="sites">Sites</Label>
                    <Input
                      id="sites"
                      type="number"
                      value={formData.default_values.sites}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        default_values: { ...prev.default_values, sites: parseInt(e.target.value) || 0 }
                      }))}
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <Label className="text-base font-medium">Template Items</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addTemplateItem}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add Item
                  </Button>
                </div>
                
                {formData.template_items.map((item, index) => (
                  <Card key={index} className="p-4 mb-2">
                    <div className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-3">
                        <Label>Product</Label>
                        <Select onValueChange={(value) => loadProductData(index, value)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select product" />
                          </SelectTrigger>
                          <SelectContent>
                            {products.map(product => (
                              <SelectItem key={product.id} value={product.id}>
                                {product.category_name} - {product.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-2">
                        <Label>Product Name</Label>
                        <Input
                          value={item.productName}
                          onChange={(e) => updateTemplateItem(index, 'productName', e.target.value)}
                          placeholder="Product name"
                        />
                      </div>
                      <div className="col-span-1">
                        <Label>Qty</Label>
                        <Input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => updateTemplateItem(index, 'quantity', parseInt(e.target.value) || 0)}
                        />
                      </div>
                      <div className="col-span-2">
                        <Label>Unit Price</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) => updateTemplateItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="col-span-2">
                        <Label>Unit Cost</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.unitCost}
                          onChange={(e) => updateTemplateItem(index, 'unitCost', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="col-span-1">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => removeTemplateItem(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
                <Button type="submit">
                  {editingTemplate ? 'Update Template' : 'Create Template'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {templates.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-10">
              <Package className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No templates found</h3>
              <p className="text-muted-foreground text-center mb-4">
                Create your first quote template to streamline your quoting process
              </p>
              <Button onClick={() => setIsCreating(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Template
              </Button>
            </CardContent>
          </Card>
        ) : (
          templates.map((template) => (
            <Card key={template.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {template.name}
                      {!template.is_active && <Badge variant="secondary">Inactive</Badge>}
                    </CardTitle>
                    <CardDescription>{template.description}</CardDescription>
                  </div>
                  <div className="flex space-x-2">
                    <Button variant="outline" size="sm" onClick={() => handleEdit(template)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => handleDelete(template.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center gap-4">
                    <Badge variant="outline">{template.category}</Badge>
                    <span className="text-sm text-muted-foreground">
                      {template.template_items.length} items
                    </span>
                  </div>
                  
                  {template.default_values && Object.keys(template.default_values).length > 0 && (
                    <div className="flex gap-4 text-sm">
                      {template.default_values.users && (
                        <span><Users className="h-4 w-4 inline mr-1" />{template.default_values.users} users</span>
                      )}
                      {template.default_values.devices && (
                        <span><Building className="h-4 w-4 inline mr-1" />{template.default_values.devices} devices</span>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}