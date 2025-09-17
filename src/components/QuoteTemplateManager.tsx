import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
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
import { Plus, Edit, Trash2, Package, Filter } from 'lucide-react';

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
  new_quote_format: string | null;
}

interface QuoteTemplateManagerProps {
  onClose?: () => void;
  onTemplatesUpdated?: () => void;
}

export function QuoteTemplateManager({ onClose, onTemplatesUpdated }: QuoteTemplateManagerProps) {
  console.log("QuoteTemplateManager: Component mounting");
  
  const { profile } = useAuth();
  const [templates, setTemplates] = useState<QuoteTemplate[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [quoteFormats, setQuoteFormats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authRetryCount, setAuthRetryCount] = useState(0);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<QuoteTemplate | null>(null);
  const [quoteFormatFilter, setQuoteFormatFilter] = useState<string>('all');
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

  console.log("QuoteTemplateManager: Current state - loading:", loading, "error:", error, "profile:", profile?.email);

  // Removed debug logging

  useEffect(() => {
    console.log("QuoteTemplateManager: useEffect running");
    try {
      fetchTemplates();
      fetchProducts();
    } catch (err) {
      console.error("QuoteTemplateManager: useEffect error:", err);
      setError("Failed to initialize component: " + (err instanceof Error ? err.message : String(err)));
    }
  }, []);

  const fetchTemplates = async (retryCount = 0) => {
    try {
      setError(null);
      console.log('QuoteTemplateManager: Fetching templates, attempt:', retryCount + 1);
      console.log('QuoteTemplateManager: Current profile:', profile ? { email: profile.email, role: profile.role } : 'No profile');
      
      // Check session validity first
      const { data: sessionData } = await supabase.auth.getSession();
      console.log('QuoteTemplateManager: Session check:', sessionData.session ? 'Valid session' : 'No session');
      
      if (!sessionData.session && retryCount === 0) {
        console.log('QuoteTemplateManager: Attempting session refresh...');
        const { error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) {
          console.error('QuoteTemplateManager: Session refresh failed:', refreshError);
          throw new Error('Session expired. Please log in again.');
        }
        console.log('QuoteTemplateManager: Session refreshed, retrying...');
        return fetchTemplates(retryCount + 1);
      }
      
      // Enhanced auth checking with retries
      if (!profile) {
        console.log('QuoteTemplateManager: No profile available');
        if (retryCount < 2) {
          console.log('QuoteTemplateManager: Retrying profile fetch in 1 second...');
          setAuthRetryCount(retryCount + 1);
          setTimeout(() => fetchTemplates(retryCount + 1), 1000);
          return;
        }
        throw new Error('Authentication required. Please sign in to access templates.');
      }
      
      // Allow admin, manager, and rep roles to access templates
      const allowedRoles = ['admin', 'manager', 'rep'];
      console.log('QuoteTemplateManager: Checking permissions for role:', profile.role);
      if (!profile.role || !allowedRoles.includes(profile.role)) {
        console.error('QuoteTemplateManager: Access denied for role:', profile.role);
        throw new Error(`Access denied. Your role (${profile.role || 'unknown'}) does not have permission to access templates. Contact your administrator for access.`);
      }
      
      console.log('QuoteTemplateManager: User authorized, fetching templates...');
      
      // Try direct query first, then with explicit user context
      let queryResult = await supabase
        .from('quote_templates')
        .select('*')
        .order('created_at', { ascending: false });

      console.log('QuoteTemplateManager: Query result:', queryResult.error ? 'Error' : `Success (${queryResult.data?.length || 0} templates)`);

      // Retry once if initial query fails
      if (queryResult.error && retryCount < 1) {
        console.log('QuoteTemplateManager: Retrying query after error:', queryResult.error.message);
        await new Promise(resolve => setTimeout(resolve, 500));
        queryResult = await supabase
          .from('quote_templates')
          .select('*')
          .order('created_at', { ascending: false });
        console.log('QuoteTemplateManager: Retry result:', queryResult.error ? 'Error' : `Success (${queryResult.data?.length || 0} templates)`);
      }

      if (queryResult.error) {
        console.error('QuoteTemplateManager: Database error:', queryResult.error);
        // Check if it's a permissions error and suggest solution
        if (queryResult.error.message?.includes('permission') || queryResult.error.message?.includes('policy')) {
          throw new Error(`Database access denied. This may be due to role-based security policies. Please ensure you're logged in with the correct permissions or contact your administrator.`);
        }
        
        throw queryResult.error;
      }
      
      const { data } = queryResult;
      console.log('QuoteTemplateManager: Templates loaded successfully:', data?.length || 0);
      setTemplates((data || []) as QuoteTemplate[]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch quote templates';
      console.error('QuoteTemplateManager: fetchTemplates error:', error);
      setError(errorMessage);
      toast({
        title: "Error Loading Templates",
        description: errorMessage,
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
          new_quote_format,
          product_categories(name)
        `)
        .eq('is_active', true)
        .order('new_quote_format', { nullsFirst: false });

      if (error) throw error;
      
      const formattedProducts = data?.map(product => ({
        ...product,
        category_name: product.product_categories?.name || 'Unknown'
      })) || [];
      
      setProducts(formattedProducts);

      // Extract unique quote formats for filtering
      const uniqueFormats = [...new Set(formattedProducts.map(p => p.new_quote_format).filter(Boolean))];
      setQuoteFormats(uniqueFormats);
    } catch (error) {
      console.error('Failed to fetch products:', error);
      toast({
        title: "Error",
        description: "Failed to fetch products",
        variant: "destructive",
      });
    }
  };

  // Filter products based on selected quote format
  const filteredProducts = quoteFormatFilter === 'all' || !quoteFormatFilter
    ? products
    : products.filter(p => p.new_quote_format === quoteFormatFilter);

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
      onTemplatesUpdated?.();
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
      onTemplatesUpdated?.();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete quote template",
        variant: "destructive",
      });
    }
  };

  const addTemplateItem = () => {
    setFormData({
      ...formData,
      template_items: [
        ...formData.template_items,
        {
          product_id: '',
          product_name: '',
          category: '',
          new_quote_format: '',
          quantity: 1,
          unit_price: 0,
          unit_cost: 0
        }
      ]
    });
  };

  const updateTemplateItem = (index: number, field: string, value: any) => {
    const updatedItems = [...formData.template_items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setFormData({ ...formData, template_items: updatedItems });
  };

  const removeTemplateItem = (index: number) => {
    const updatedItems = formData.template_items.filter((_, i) => i !== index);
    setFormData({ ...formData, template_items: updatedItems });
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
    setIsCreating(false);
    setEditingTemplate(null);
  };

  const loadProductData = (index: number, productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      updateTemplateItem(index, 'product_id', product.id);
      updateTemplateItem(index, 'product_name', product.name);
      updateTemplateItem(index, 'category', product.category_name);
      updateTemplateItem(index, 'new_quote_format', product.new_quote_format || '');
      updateTemplateItem(index, 'unit_price', product.unit_price);
      updateTemplateItem(index, 'unit_cost', product.unit_cost);
    }
  };

  if (loading) {
    return (
      <div className="p-6 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p>Loading templates...</p>
        <p className="text-sm text-muted-foreground mt-2">
          {profile ? `Authenticated as ${profile.email} (${profile.role})` : 'Waiting for authentication...'}
        </p>
        {authRetryCount > 0 && (
          <p className="text-sm text-yellow-600 mt-1">
            Retrying authentication... ({authRetryCount}/2)
          </p>
        )}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center">
        <div className="text-destructive mb-4">
          <Package className="h-16 w-16 mx-auto mb-2 opacity-50" />
          <h3 className="text-lg font-semibold">Error Loading Templates</h3>
          <p className="text-sm text-muted-foreground mb-2">{error}</p>
          <div className="text-xs text-muted-foreground mt-2 p-2 bg-muted rounded">
            <p><strong>Debug Info:</strong></p>
            <p>User: {profile?.email || 'Not authenticated'}</p>
            <p>Role: {profile?.role || 'Unknown'}</p>
            <p>Profile ID: {profile?.id || 'N/A'}</p>
          </div>
        </div>
        <div className="space-y-2">
          <Button onClick={() => { 
            setError(null); 
            setLoading(true); 
            setAuthRetryCount(0);
            fetchTemplates(); 
          }}>
            Try Again
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => window.location.reload()}
          >
            Refresh Page
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Quote Template Manager
            </CardTitle>
            <CardDescription>
              Create and manage reusable quote templates with predefined products and settings.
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
        {/* Product Filter */}
        <div className="flex gap-4">
          <div className="flex-1">
            <Label htmlFor="quote-format-filter">Filter Products by Quote Format</Label>
            <Select
              value={quoteFormatFilter}
              onValueChange={setQuoteFormatFilter}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Quote Formats" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Quote Formats</SelectItem>
                {quoteFormats.map((format) => (
                  <SelectItem key={format} value={format}>
                    {format}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isCreating ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Template Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Small Business Package"
                  required
                />
              </div>
              <div>
                <Label htmlFor="category">Category</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData({ ...formData, category: value })}
                >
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
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Template description..."
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label htmlFor="is_active">Active Template</Label>
            </div>

            {/* Default Values */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Default Values</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div>
                  <Label htmlFor="users">Users</Label>
                  <Input
                    id="users"
                    type="number"
                    value={formData.default_values.users}
                    onChange={(e) => setFormData({
                      ...formData,
                      default_values: { ...formData.default_values, users: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
                <div>
                  <Label htmlFor="mailboxes">Mailboxes</Label>
                  <Input
                    id="mailboxes"
                    type="number"
                    value={formData.default_values.mailboxes}
                    onChange={(e) => setFormData({
                      ...formData,
                      default_values: { ...formData.default_values, mailboxes: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
                <div>
                  <Label htmlFor="devices">Devices</Label>
                  <Input
                    id="devices"
                    type="number"
                    value={formData.default_values.devices}
                    onChange={(e) => setFormData({
                      ...formData,
                      default_values: { ...formData.default_values, devices: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
                <div>
                  <Label htmlFor="sites">Sites</Label>
                  <Input
                    id="sites"
                    type="number"
                    value={formData.default_values.sites}
                    onChange={(e) => setFormData({
                      ...formData,
                      default_values: { ...formData.default_values, sites: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
                <div>
                  <Label htmlFor="lightUserPercent">Light User %</Label>
                  <Input
                    id="lightUserPercent"
                    type="number"
                    value={formData.default_values.lightUserPercent}
                    onChange={(e) => setFormData({
                      ...formData,
                      default_values: { ...formData.default_values, lightUserPercent: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
              </div>
            </div>

            {/* Template Items */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">Template Items</h3>
                <Button type="button" onClick={addTemplateItem} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Item
                </Button>
              </div>

              {formData.template_items.map((item, index) => (
                <Card key={index} className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div className="md:col-span-2">
                      <Label>Product</Label>
                      <Select
                        value={item.product_id}
                        onValueChange={(value) => loadProductData(index, value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select product" />
                        </SelectTrigger>
                        <SelectContent>
                          {filteredProducts.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              <div className="flex flex-col">
                                <span>{product.name}</span>
                                <Badge variant="outline" className="text-xs">
                                  {product.new_quote_format || 'No Format'}
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Quantity</Label>
                      <Input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => updateTemplateItem(index, 'quantity', parseInt(e.target.value) || 1)}
                        min="1"
                      />
                    </div>
                    <div>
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
                  {item.product_id && (
                    <div className="mt-2 text-sm text-muted-foreground">
                      <Badge variant="secondary" className="mr-2">{item.new_quote_format || 'No Format'}</Badge>
                      <Badge variant="outline">{item.category}</Badge>
                    </div>
                  )}
                </Card>
              ))}
            </div>

            <div className="flex gap-2">
              <Button type="submit">
                {editingTemplate ? 'Update Template' : 'Create Template'}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">Existing Templates</h3>
              <Button onClick={() => setIsCreating(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Template
              </Button>
            </div>

            {templates.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center">
                  <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Templates Found</h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first quote template to standardize your pricing and product offerings.
                  </p>
                  <Button onClick={() => setIsCreating(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create First Template
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {templates.map((template) => (
                  <Card key={template.id}>
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold">{template.name}</h4>
                            <Badge variant={template.is_active ? "default" : "secondary"}>
                              {template.is_active ? "Active" : "Inactive"}
                            </Badge>
                            <Badge variant="outline">{template.category}</Badge>
                          </div>
                          <p className="text-muted-foreground">{template.description}</p>
                          <div className="text-sm text-muted-foreground">
                            {template.template_items?.length || 0} items • 
                            Created {new Date(template.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEdit(template)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDelete(template.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}