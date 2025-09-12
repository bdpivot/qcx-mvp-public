import React, { useState, useReducer, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { escapeHtml, sanitizeInput, validateNumericInput, validateEmail } from '@/lib/security';
import { formatCurrency, formatNumber, calculateTax, separateMicrosoftProducts } from '@/lib/formatters';
import { downloadPDFDocument, downloadHTMLDocument, generateQuoteHTML } from '@/lib/pdfUtils';
import { SignwellAPI, SignwellRequest, SignwellResponse } from '@/lib/signwell';
import { AdminSettings, defaultConfig, AdminConfig } from '@/components/AdminSettings';
import { ProductPricingManager } from '@/components/ProductPricingManager';
import { QuoteTemplateManager } from '@/components/QuoteTemplateManager';
import { QuotePreview } from '@/components/QuotePreview';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { FileText, Calculator, Users, Server, Mail, Building, Download, Send, Percent, Settings, Signature, PenTool, Eye, Calendar } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// Types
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
  primaryVendor?: string;
  pricingModel?: string;
  isManaged?: boolean;
  isProduct?: boolean;
}

interface QuoteTemplate {
  id: string;
  name: string;
  description: string;
  defaultValues: {
    users: number;
    mailboxes: number;
    devices: number;
    sites: number;
    lightUserPercent: number;
  };
  items: Omit<QuoteItem, 'id' | 'total'>[];
}

interface Quote {
  id: string;
  customerName: string;
  customerEmail: string;
  createdDate: string;
  templateId?: string;
  status: 'draft' | 'sent' | 'approved' | 'rejected';
  items: QuoteItem[];
  subtotal: number;
  tax: number;
  total: number;
  notes: string;
  contractTerm?: 12 | 24 | 36 | 39;
  trialMonthlyAmount?: number;
  bottomLineDiscount?: number;
}

// Quote Reducer
type QuoteAction = 
  | { type: 'SET_CUSTOMER_INFO'; payload: { name: string; email: string } }
  | { type: 'ADD_ITEM'; payload: QuoteItem }
  | { type: 'UPDATE_ITEM'; payload: { id: string; updates: Partial<QuoteItem> } }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'LOAD_TEMPLATE'; payload: QuoteTemplate }
  | { type: 'SET_NOTES'; payload: string }
  | { type: 'SET_CONTRACT_TERM'; payload: 12 | 24 | 36 | 39 }
  | { type: 'SET_TRIAL_AMOUNT'; payload: number }
  | { type: 'SET_BOTTOM_DISCOUNT'; payload: number }
  | { type: 'RESET_QUOTE' };

const initialQuoteState: Quote = {
  id: '',
  customerName: '',
  customerEmail: '',
  createdDate: new Date().toISOString().split('T')[0],
  status: 'draft',
  items: [],
  subtotal: 0,
  tax: 0,
  total: 0,
  notes: '',
  contractTerm: 36,
  trialMonthlyAmount: 0,
  bottomLineDiscount: 0
};

function createQuoteReducer(adminConfig: AdminConfig) {
  return function quoteReducer(state: Quote, action: QuoteAction): Quote {
    const recalculateTotals = (items: QuoteItem[], bottomDiscount = 0) => {
      // Apply bottom line discount only to NOAH products and Complete Care
      const discountedItems = items.map(item => {
        const isNoahProduct = item.category.toLowerCase().includes('managed') || 
                             item.category.toLowerCase().includes('security') ||
                             item.category.toLowerCase().includes('backup') ||
                             item.productName.toLowerCase().includes('complete care') ||
                             item.productName.toLowerCase().includes('noah');
        
        if (isNoahProduct && bottomDiscount > 0) {
          const discountAmount = item.total * (bottomDiscount / 100);
          return { ...item, total: item.total - discountAmount };
        }
        return item;
      });
      
      const subtotal = discountedItems.reduce((sum, item) => sum + item.total, 0);
      const tax = calculateTax(discountedItems, adminConfig.taxRate, adminConfig.nonTaxableCategories);
      return { subtotal, tax, total: subtotal + tax };
    };

    switch (action.type) {
      case 'SET_CUSTOMER_INFO':
        return {
          ...state,
          customerName: action.payload.name,
          customerEmail: action.payload.email
        };
      
      case 'ADD_ITEM':
        const newItems = [...state.items, action.payload];
        const { subtotal, tax, total } = recalculateTotals(newItems, state.bottomLineDiscount);
        return {
          ...state,
          items: newItems,
          subtotal,
          tax,
          total
        };
      
      case 'UPDATE_ITEM':
        const updatedItems = state.items.map(item => 
          item.id === action.payload.id 
            ? { ...item, ...action.payload.updates, total: (action.payload.updates.quantity || item.quantity) * (action.payload.updates.unitPrice || item.unitPrice) }
            : item
        );
        const updatedTotals = recalculateTotals(updatedItems, state.bottomLineDiscount);
        return {
          ...state,
          items: updatedItems,
          ...updatedTotals
        };
      
      case 'REMOVE_ITEM':
        const filteredItems = state.items.filter(item => item.id !== action.payload);
        const filteredTotals = recalculateTotals(filteredItems, state.bottomLineDiscount);
        return {
          ...state,
          items: filteredItems,
          ...filteredTotals
        };
      
      case 'LOAD_TEMPLATE':
        const templateItems = action.payload.items.map(item => ({
          ...item,
          id: Math.random().toString(36).substr(2, 9),
          total: item.quantity * item.unitPrice
        }));
        const templateTotals = recalculateTotals(templateItems, state.bottomLineDiscount);
        return {
          ...state,
          templateId: action.payload.id,
          items: templateItems,
          ...templateTotals
        };
      
      case 'SET_NOTES':
        return { ...state, notes: action.payload };
      
      case 'SET_CONTRACT_TERM':
        return { ...state, contractTerm: action.payload };
      
      case 'SET_TRIAL_AMOUNT':
        return { ...state, trialMonthlyAmount: action.payload };
      
      case 'SET_BOTTOM_DISCOUNT':
        const discountTotals = recalculateTotals(state.items, action.payload);
        return { 
          ...state, 
          bottomLineDiscount: action.payload,
          ...discountTotals
        };
      
      case 'RESET_QUOTE':
        return { ...initialQuoteState, id: Math.random().toString(36).substr(2, 9) };
      
      default:
        return state;
    }
  };
}

// Templates are now loaded from Supabase database

// Templates are now loaded from Supabase database

const QuoteCalculator: React.FC = () => {
  const [adminConfig, setAdminConfig] = useState<AdminConfig>(() => {
    const saved = localStorage.getItem('adminConfig');
    return saved ? JSON.parse(saved) : defaultConfig;
  });
  
  const [companySettings, setCompanySettings] = useState<any>(null);
  
  const quoteReducer = createQuoteReducer(adminConfig);
  const [quote, dispatch] = useReducer(quoteReducer, { 
    ...initialQuoteState, 
    id: Math.random().toString(36).substr(2, 9) 
  });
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
  const [lightUserPercent, setLightUserPercent] = useState(30);
  const [showAdminSettings, setShowAdminSettings] = useState(false);
  const [signwellAPI, setSignwellAPI] = useState<SignwellAPI | null>(null);
  const [showProductPricing, setShowProductPricing] = useState(false);
  const [showTemplateManager, setShowTemplateManager] = useState(false);
  const [showQuotePreview, setShowQuotePreview] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [recentQuotes, setRecentQuotes] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const { toast } = useToast();
  const { isAdmin, isManager } = useAuth();

  // Initialize Signwell API when config changes
  useEffect(() => {
    if (adminConfig.signwellConfig.enabled && adminConfig.signwellConfig.apiKey) {
      setSignwellAPI(new SignwellAPI({ apiKey: adminConfig.signwellConfig.apiKey }));
    } else {
      setSignwellAPI(null);
    }
  }, [adminConfig.signwellConfig]);

  useEffect(() => {
    loadCompanySettings();
  }, []);

  const loadCompanySettings = async () => {
    try {
      const { data, error } = await supabase
        .from('company_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      setCompanySettings(data);
    } catch (error) {
      console.error('Error loading company settings:', error);
    }
  };

  // Fetch templates and products on component mount
  useEffect(() => {
    // Clear any old localStorage product data that might interfere
    localStorage.removeItem('productPricing');
    
    fetchTemplates();
    fetchRecentQuotes();
    fetchProducts();
    fetchCategories();
  }, []);

  const fetchTemplates = async () => {
    try {
      const { data, error } = await supabase
        .from('quote_templates')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setTemplates(data || []);
    } catch (error) {
      console.error('Failed to fetch templates:', error);
    }
  };

  const fetchRecentQuotes = async () => {
    try {
      const { data, error } = await supabase.rpc('get_recent_quotes_summary', { limit_count: 5 });

      if (error) throw error;
      setRecentQuotes(data || []);
    } catch (error) {
      console.error('Failed to fetch recent quotes:', error);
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
          microsoft_name,
          sort_order,
          product_categories!inner(name, sort_order)
        `)
        .eq('is_active', true)
        .order('product_categories(sort_order)', { ascending: true })
        .order('sort_order', { ascending: true })
        .order('name');

      if (error) throw error;
      
      const formattedProducts = data?.map(product => ({
        ...product,
        category_name: product.product_categories.name
      })) || [];
      
      setProducts(formattedProducts);
    } catch (error) {
      console.error('Failed to fetch products:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('product_categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;
      setCategories(data || []);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const handleGeneratePDF = async (documentType: 'order' | 'addendum') => {
    if (quote.items.length === 0) {
      toast({
        title: "No Items",
        description: "Please add items to the quote before generating PDF.",
        variant: "destructive"
      });
      return;
    }

    try {
      const content = generateQuoteHTML(quote, documentType, adminConfig);
      const filename = documentType === 'order' ? 
        `Order-Form-${quote.customerName || 'Draft'}` : 
        `Microsoft-Addendum-${quote.customerName || 'Draft'}`;
      
      await downloadPDFDocument(content, filename);
      
      toast({
        title: "PDF Downloaded",
        description: "PDF has been generated and downloaded successfully.",
        variant: "default"
      });
    } catch (error) {
      console.error('PDF generation error:', error);
      
      // Fallback to HTML download if PDF fails
      try {
        const content = generateQuoteHTML(quote, documentType, adminConfig);
        const filename = documentType === 'order' ? 
          `Order-Form-${quote.customerName || 'Draft'}` : 
          `Microsoft-Addendum-${quote.customerName || 'Draft'}`;
        
        downloadHTMLDocument(content, filename, { openPrintDialog: true });
        
        toast({
          title: "PDF Generation Failed - HTML Fallback",
          description: "PDF generation failed, but document opened for printing. You can save as PDF from your browser.",
          variant: "default"
        });
      } catch (fallbackError) {
        toast({
          title: "Document Generation Failed",
          description: "There was an error generating the document. Please try again.",
          variant: "destructive"
        });
      }
    }
  };

  const handleLoadQuote = async (savedQuote: any) => {
    dispatch({ type: 'SET_CUSTOMER_INFO', payload: { 
      name: savedQuote.contact_name, 
      email: savedQuote.contact_email 
    }});
    
    // Parse and load quote items from saved quote data
    if (savedQuote.quote_data && Array.isArray(savedQuote.quote_data)) {
      savedQuote.quote_data.forEach((item: any) => {
        const quoteItem: QuoteItem = {
          id: Math.random().toString(36).substr(2, 9),
          category: item.category || 'Other',
          productName: item.productName || item.name,
          microsoftName: item.microsoftName || '',
          quantity: item.quantity || 1,
          unitPrice: item.unitPrice || item.price || 0,
          unitCost: item.unitCost || 0,
          total: (item.quantity || 1) * (item.unitPrice || item.price || 0),
          description: item.description || ''
        };
        dispatch({ type: 'ADD_ITEM', payload: quoteItem });
      });
    }
    
    toast({
      title: "Quote Loaded",
      description: `Loaded quote for ${savedQuote.contact_name}`,
    });
  };
  
  const handleLoadTemplate = (template: any) => {
    if (template.template_items && template.template_items.length > 0) {
      // Add template items to quote
      template.template_items.forEach((templateItem: any) => {
        // Find the actual product from our products list to get current pricing
        const product = products.find(p => p.name === templateItem.productName);
        
        const item: QuoteItem = {
          id: Math.random().toString(36).substr(2, 9),
          category: templateItem.category || product?.category_name || 'Other',
          productName: templateItem.productName,
          microsoftName: templateItem.microsoftName || product?.microsoft_name || '',
          quantity: templateItem.quantity || 1,
          unitPrice: product?.unit_price || templateItem.unitPrice || 0,
          unitCost: product?.unit_cost || templateItem.unitCost || 0,
          total: (templateItem.quantity || 1) * (product?.unit_price || templateItem.unitPrice || 0),
          description: templateItem.description || product?.description || '',
          primaryVendor: templateItem.primaryVendor || '',
          pricingModel: templateItem.pricingModel || '',
          isManaged: templateItem.isManaged || false,
          isProduct: templateItem.isProduct || false
        };
        dispatch({ type: 'ADD_ITEM', payload: item });
      });
    }
    
    toast({
      title: "Template Loaded",
      description: `${template.name} has been applied to your quote with current pricing.`,
    });
  };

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
        const combinedDescription = selectedProductsData
          .map(p => p.description)
          .filter(Boolean)
          .join('; ');
        
        setNewItem(prev => ({
          ...prev,
          productName: productNames,
          microsoftName: microsoftNames,
          unitPrice: averagePrice,
          description: combinedDescription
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
    console.log('Adding item with current products state:', products);
    console.log('Selected products:', selectedProducts);
    console.log('New item data:', newItem);
    
    if (!newItem.category || selectedProducts.length === 0) {
      toast({
        title: "Invalid Item",
        description: "Please select a category and at least one product.",
        variant: "destructive"
      });
      return;
    }

    // Create separate line items for each selected product
    selectedProducts.forEach(productId => {
      const product = products.find(p => p.id === productId);
      if (!product) return;

      const sanitizedProductName = sanitizeInput(product.name);
      const sanitizedMicrosoftName = sanitizeInput(product.microsoft_name || '');
      const sanitizedDescription = sanitizeInput(product.description || '');
      const validatedQuantity = validateNumericInput(newItem.quantity, 1);
      const validatedUnitPrice = validateNumericInput(product.unit_price || 0, 0);
      
      if (validatedUnitPrice <= 0) {
        toast({
          title: "Invalid Price",
          description: `Product "${product.name}" has no price set. Please check pricing configuration.`,
          variant: "destructive"
        });
        return;
      }

      const item: QuoteItem = {
        id: Math.random().toString(36).substr(2, 9),
        category: newItem.category,
        productName: sanitizedProductName,
        microsoftName: sanitizedMicrosoftName,
        quantity: validatedQuantity,
        unitPrice: validatedUnitPrice,
        unitCost: product.unit_cost || 0,
        total: validatedQuantity * validatedUnitPrice,
        description: sanitizedDescription
      };

      dispatch({ type: 'ADD_ITEM', payload: item });
    });
    
    // Reset form
    setSelectedCategory('');
    setSelectedProducts([]);
    setNewItem({
      category: '',
      productName: '',
      microsoftName: '',
      quantity: 1,
      unitPrice: 0,
      description: ''
    });

    toast({
      title: "Items Added",
      description: `${selectedProducts.length} item(s) have been added to the quote as separate line items.`,
    });
  };

  const handleUpdateItem = (id: string, field: string, value: any) => {
    dispatch({ 
      type: 'UPDATE_ITEM', 
      payload: { id, updates: { [field]: value } } 
    });
  };

  const handleRemoveItem = (id: string) => {
    dispatch({ type: 'REMOVE_ITEM', payload: id });
    toast({
      title: "Item Removed",
      description: "Quote item has been removed.",
    });
  };


  const handleSendForSignature = async (documentType: 'order' | 'addendum') => {
    if (!signwellAPI) {
      toast({
        title: "E-Signature Not Configured",
        description: "Please configure Signwell API in admin settings.",
        variant: "destructive"
      });
      return;
    }

    if (!quote.customerEmail || !quote.customerName) {
      toast({
        title: "Missing Customer Information",
        description: "Please provide customer name and email for e-signature.",
        variant: "destructive"
      });
      return;
    }

    try {
      // For e-signature, we need to generate content but sending is not implemented yet
      // This functionality requires proper document signing integration
      toast({
        title: "E-Signature Feature",
        description: "E-signature functionality requires additional setup. Use Print/PDF for now.",
        variant: "default"
      });
      return;
    } catch (error) {
      console.error('E-signature setup failed:', error);
      toast({
        title: "E-Signature Failed",
        description: "Unable to set up e-signature. Use Print/PDF instead.",
        variant: "destructive"
      });
      return;
    }
  };

  const handlePreviewPDF = async (documentType: 'order' | 'addendum') => {
    if (quote.items.length === 0) {
      toast({
        title: "No Items",
        description: "Please add items to the quote before previewing.",
        variant: "destructive",
      });
      return;
    }

    try {
      const content = generateQuoteHTML(quote, documentType, adminConfig);
      const filename = documentType === 'order' ? 
        `Order-Form-${quote.customerName || 'Draft'}` : 
        `Microsoft-Addendum-${quote.customerName || 'Draft'}`;

      downloadHTMLDocument(content, filename, { openPrintDialog: true });

      toast({
        title: "Preview Opened", 
        description: "Document opened for printing. Use your browser's print function to save as PDF.",
        variant: "default"
      });
    } catch (error) {
      console.error('PDF preview failed:', error);
      toast({
        title: "Preview Failed",
        description: "Unable to preview document. Please try again.",
        variant: "destructive"
      });
    }
  };

  const calculateAdjustedSupport = (basePrice: number) => {
    const reduction = (lightUserPercent / 100) * 0.2; // 20% max reduction
    return basePrice * (1 - reduction);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted p-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent mb-2">
            MSP Quote Calculator
          </h1>
          <p className="text-muted-foreground">Professional quote generation system</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Templates and Customer Info */}
          <div className="space-y-6">
            {/* Quick Templates */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Quick Templates
                </CardTitle>
                <CardDescription>
                  Start with pre-configured solutions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {templates.length > 0 ? (
                  <TooltipProvider>
                    {templates.map((template) => (
                      <Tooltip key={template.id}>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full justify-start h-auto p-4"
                            onClick={() => handleLoadTemplate(template)}
                          >
                            <div className="text-left">
                              <div className="font-medium">{template.name}</div>
                              <div className="flex gap-2 mt-2">
                                <Badge variant="secondary" className="text-xs">
                                  <Users className="h-3 w-3 mr-1" />
                                  {template.default_values?.users || 50} users
                                </Badge>
                                <Badge variant="secondary" className="text-xs">
                                  {template.template_items?.length || 0} items
                                </Badge>
                              </div>
                            </div>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-xs">
                          <p>{template.description}</p>
                        </TooltipContent>
                      </Tooltip>
                    ))}
                  </TooltipProvider>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-muted-foreground text-sm">No templates available</p>
                    {isAdmin && (
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => setShowTemplateManager(true)}
                        className="mt-2"
                      >
                        Create Templates
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Quotes */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Recent Quotes
                </CardTitle>
                <CardDescription>
                  Load from your recent quote history
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentQuotes.length > 0 ? (
                  recentQuotes.map((quote) => (
                    <Button
                      key={quote.id}
                      variant="outline"
                      className="w-full justify-start h-auto p-4"
                      onClick={() => handleLoadQuote(quote)}
                    >
                      <div className="text-left w-full">
                        <div className="font-medium">{quote.contact_name || quote.company_name}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatCurrency(quote.total_amount)} • {new Date(quote.created_at).toLocaleDateString()}
                        </div>
                        <div className="flex gap-2 mt-2">
                          <Badge variant="secondary" className="text-xs">
                            {quote.status}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            Quote #{quote.quote_number}
                          </Badge>
                        </div>
                      </div>
                    </Button>
                  ))
                ) : (
                  <div className="text-center py-4">
                    <p className="text-muted-foreground text-sm">No recent quotes found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Create your first quote to see it here
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Customer Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building className="h-5 w-5" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="customerName">Customer Name</Label>
                  <Input
                    id="customerName"
                    value={quote.customerName}
                    onChange={(e) => {
                      const sanitizedName = sanitizeInput(e.target.value);
                      dispatch({ 
                        type: 'SET_CUSTOMER_INFO', 
                        payload: { name: sanitizedName, email: quote.customerEmail } 
                      });
                    }}
                    placeholder="Enter customer name"
                  />
                </div>
                <div>
                  <Label htmlFor="customerEmail">Customer Email</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={quote.customerEmail}
                    onChange={(e) => {
                      const sanitizedEmail = sanitizeInput(e.target.value);
                      if (sanitizedEmail && !validateEmail(sanitizedEmail)) {
                        toast({
                          title: "Invalid Email",
                          description: "Please enter a valid email address.",
                          variant: "destructive"
                        });
                        return;
                      }
                      dispatch({ 
                        type: 'SET_CUSTOMER_INFO', 
                        payload: { name: quote.customerName, email: sanitizedEmail } 
                      });
                    }}
                    placeholder="customer@company.com"
                  />
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <Label htmlFor="contractTerm" className="text-base font-semibold text-blue-900 flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Contract Term Length
                  </Label>
                  <p className="text-sm text-blue-700 mb-3">Select the contract duration for this engagement</p>
                  <Select
                    value={quote.contractTerm?.toString() || '36'}
                    onValueChange={(value) => dispatch({ 
                      type: 'SET_CONTRACT_TERM', 
                      payload: Number(value) as 12 | 24 | 36 | 39 
                    })}
                  >
                    <SelectTrigger className="bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12">12 Months</SelectItem>
                      <SelectItem value="24">24 Months</SelectItem>
                      <SelectItem value="36">36 Months (Default)</SelectItem>
                      <SelectItem value="39">39 Months (with 90-day trial)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {quote.contractTerm === 39 && (
                  <div>
                    <Label htmlFor="trialAmount">Trial Monthly Amount</Label>
                    <Input
                      id="trialAmount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={quote.trialMonthlyAmount || 0}
                      onChange={(e) => dispatch({ 
                        type: 'SET_TRIAL_AMOUNT', 
                        payload: Number(e.target.value) 
                      })}
                      placeholder="Based on NOAH quote total"
                    />
                    <p className="text-sm text-muted-foreground mt-1">
                      Enter initial amount for 90-day trial period
                    </p>
                  </div>
                )}
                
                <div>
                  <Label htmlFor="bottomDiscount">Bottom Line Discount (%)</Label>
                  <Input
                    id="bottomDiscount"
                    type="number"
                    min="0"
                    max="50"
                    step="0.1"
                    value={quote.bottomLineDiscount || 0}
                    onChange={(e) => dispatch({ 
                      type: 'SET_BOTTOM_DISCOUNT', 
                      payload: Number(e.target.value) 
                    })}
                    placeholder="0"
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    Applies only to NOAH products and Complete Care
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="lightUserPercent" className="flex items-center gap-2">
                    <Percent className="h-4 w-4" />
                    Light Use Users: {lightUserPercent}%
                  </Label>
                  <Input
                    id="lightUserPercent"
                    type="range"
                    min="0"
                    max="50"
                    value={lightUserPercent}
                    onChange={(e) => setLightUserPercent(Number(e.target.value))}
                    className="mt-2"
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    Reduces support costs by up to 20%
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Center Column - Quote Items */}
          <div className="lg:col-span-2 space-y-6">
            {/* Add New Item */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-5 w-5" />
                  Add Quote Item
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="category">Category</Label>
                    <Select
                      value={selectedCategory}
                      onValueChange={handleCategoryChange}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category first" />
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
                  <div>
                    <Label htmlFor="productSelect">
                      Select Products 
                      {selectedProducts.length > 0 && (
                        <Badge variant="secondary" className="ml-2">
                          {selectedProducts.length} selected
                        </Badge>
                      )}
                    </Label>
                    <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto">
                      {selectedCategory ? (
                        products
                          .filter(p => p.category_name === selectedCategory)
                          .sort((a, b) => {
                            // Sort NOAH Complete Care first
                            const aIsCompletecare = a.name.toLowerCase().includes('complete care');
                            const bIsCompletecare = b.name.toLowerCase().includes('complete care');
                            if (aIsCompletecare && !bIsCompletecare) return -1;
                            if (bIsCompletecare && !aIsCompletecare) return 1;
                            return a.name.localeCompare(b.name);
                          })
                          .map((product) => (
                            <div key={product.id} className="flex items-center space-x-2">
                              <Checkbox
                                id={`product-${product.id}`}
                                checked={selectedProducts.includes(product.id)}
                                onCheckedChange={() => handleProductSelect(product.id)}
                              />
                              <label
                                htmlFor={`product-${product.id}`}
                                className="flex-1 flex items-center justify-between text-sm cursor-pointer"
                              >
                                <span>{product.name}</span>
                                <span className="text-muted-foreground">
                                  {formatCurrency(product.unit_price)}
                                </span>
                              </label>
                            </div>
                          ))
                      ) : (
                        <div className="text-center py-4 text-muted-foreground text-sm">
                          Select a category first
                        </div>
                      )}
                    </div>
                    {selectedProducts.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {selectedProducts.map(productId => {
                          const product = products.find(p => p.id === productId);
                          return product ? (
                            <Badge 
                              key={productId} 
                              variant="outline" 
                              className="text-xs cursor-pointer hover:bg-destructive/10"
                              onClick={() => handleProductSelect(productId)}
                            >
                              {product.name} ×
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="microsoftName">Microsoft Product Name</Label>
                    <Input
                      id="microsoftName"
                      value={newItem.microsoftName}
                      onChange={(e) => setNewItem({ ...newItem, microsoftName: sanitizeInput(e.target.value) })}
                      placeholder="Microsoft equivalent (optional)"
                    />
                  </div>
                  <div>
                    <Label htmlFor="quantity">Quantity</Label>
                    <Input
                      id="quantity"
                      type="number"
                      min="1"
                      value={newItem.quantity}
                      onChange={(e) => setNewItem({ ...newItem, quantity: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="unitPrice">Unit Price</Label>
                    <Input
                      id="unitPrice"
                      type="number"
                      min="0"
                      step="0.01"
                      value={newItem.unitPrice}
                      onChange={(e) => setNewItem({ ...newItem, unitPrice: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Input
                      id="description"
                      value={newItem.description}
                      onChange={(e) => setNewItem({ ...newItem, description: sanitizeInput(e.target.value) })}
                      placeholder="Optional description"
                    />
                  </div>
                </div>
                <Button onClick={handleAddItem} className="w-full mt-4">
                  Add Item to Quote
                </Button>
              </CardContent>
            </Card>

            {/* Quote Items List */}
            <Card>
              <CardHeader>
                <CardTitle>Quote Items</CardTitle>
                <CardDescription>
                  {quote.items.length} items • Total: {formatCurrency(quote.total)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {quote.items.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No items added yet. Use a template or add items manually.
                  </div>
                ) : (
                  <div className="space-y-4">
                     {quote.items.map((item, index) => {
                       return (
                         <div key={item.id} className="border rounded-lg p-4">
                           <div className="grid md:grid-cols-5 gap-4 items-center">
                              <div>
                                <div className="font-medium">
                                  {item.category} 
                                  <span className="text-muted-foreground ml-1">
                                    ({item.description || item.productName.substring(0, 4).toUpperCase()})
                                  </span>
                                </div>
                              {item.microsoftName && (
                                <div className="text-sm text-muted-foreground">
                                  MS: {item.microsoftName}
                                </div>
                              )}
                            </div>
                          <div>
                            <Label>Quantity</Label>
                            <Input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleUpdateItem(item.id, 'quantity', Number(e.target.value))}
                              className="mt-1"
                            />
                          </div>
                          <div>
                            <Label>Unit Price</Label>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdateItem(item.id, 'unitPrice', Number(e.target.value))}
                              className="mt-1"
                            />
                          </div>
                          <div>
                            <Label>Total</Label>
                            <div className="text-lg font-bold text-primary mt-1">
                              {formatCurrency(item.total)}
                            </div>
                          </div>
                          <div>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleRemoveItem(item.id)}
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                        {item.description && (
                          <div className="mt-2 text-sm text-muted-foreground">
                            {item.description}
                          </div>
                        )}
                       </div>
                      );
                    })}

                    <Separator />

                    {/* Quote Summary */}
                    <div className="bg-muted/50 rounded-lg p-4">
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Subtotal (before discount)</span>
                          <span className="font-medium">
                            {formatCurrency(quote.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0))}
                          </span>
                        </div>
                        
                        {quote.bottomLineDiscount && quote.bottomLineDiscount > 0 && (
                          <div className="flex justify-between text-green-600">
                            <span className="text-sm">Bottom Line Discount ({quote.bottomLineDiscount}%)</span>
                            <span className="font-medium">
                              -{formatCurrency(
                                quote.items
                                  .filter(item => 
                                    item.category.toLowerCase().includes('managed') || 
                                    item.category.toLowerCase().includes('security') ||
                                    item.category.toLowerCase().includes('backup') ||
                                    item.productName.toLowerCase().includes('complete care') ||
                                    item.productName.toLowerCase().includes('noah')
                                  )
                                  .reduce((sum, item) => sum + (item.quantity * item.unitPrice * (quote.bottomLineDiscount || 0) / 100), 0)
                              )}
                            </span>
                          </div>
                        )}
                        
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Subtotal (after discount)</span>
                          <span className="font-medium">{formatCurrency(quote.subtotal)}</span>
                        </div>
                        
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Tax ({adminConfig.taxRate}%)</span>
                          <span className="font-medium">{formatCurrency(quote.tax)}</span>
                        </div>
                        
                        {quote.contractTerm === 39 && quote.trialMonthlyAmount && quote.trialMonthlyAmount > 0 && (
                          <div className="flex justify-between border-t pt-2">
                            <span className="text-sm font-medium text-blue-600">Trial Period (90 days)</span>
                            <span className="font-medium text-blue-600">{formatCurrency(quote.trialMonthlyAmount)}/month</span>
                          </div>
                        )}
                        
                        <div className="flex justify-between border-t pt-2">
                          <span className="text-sm text-muted-foreground font-medium">Total</span>
                          <span className="text-xl font-bold text-primary">
                            {formatCurrency(quote.total)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Notes */}
                    <div>
                      <Label htmlFor="notes">Quote Notes</Label>
                      <Textarea
                        id="notes"
                        value={quote.notes}
                        onChange={(e) => dispatch({ type: 'SET_NOTES', payload: sanitizeInput(e.target.value) })}
                        placeholder="Add any additional notes for this quote..."
                        className="mt-2"
                        rows={3}
                      />
                    </div>

                    {/* Actions */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <Button
                        onClick={() => setShowQuotePreview(true)}
                        variant="outline"
                        className="flex items-center gap-2"
                      >
                        <Eye className="h-4 w-4" />
                        Preview Quote
                      </Button>
                      <Button
                        onClick={() => handleGeneratePDF('order')}
                        className="flex items-center gap-2"
                      >
                        <Download className="h-4 w-4" />
                        Order Form
                      </Button>
                      <Button
                        onClick={() => handleGeneratePDF('addendum')}
                        variant="outline"
                        className="flex items-center gap-2"
                      >
                        <Download className="h-4 w-4" />
                        MS Addendum
                      </Button>
                      
                      <Button
                        onClick={() => dispatch({ type: 'RESET_QUOTE' })}
                        variant="outline"
                      >
                        Reset Quote
                      </Button>
                      
                       {isAdmin && (
                         <>
                           <Button
                             onClick={() => setShowProductPricing(!showProductPricing)}
                             variant="ghost"
                             className="col-span-2 lg:col-span-1 flex items-center gap-2"
                           >
                             <Calculator className="h-4 w-4" />
                             Product Pricing
                           </Button>
                           <Button
                             onClick={() => setShowTemplateManager(!showTemplateManager)}
                             variant="ghost"
                             className="col-span-2 lg:col-span-1 flex items-center gap-2"
                           >
                             <FileText className="h-4 w-4" />
                             Quote Templates
                           </Button>
                         </>
                       )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
        
        {/* Admin Settings Panel */}
        {showAdminSettings && isAdmin && (
          <div className="mt-6">
            <AdminSettings 
              config={adminConfig} 
              onConfigChange={(newConfig) => {
                setAdminConfig(newConfig);
                localStorage.setItem('adminConfig', JSON.stringify(newConfig));
              }} 
            />
          </div>
        )}
        
        {/* Product Pricing Panel */}
        {showProductPricing && isAdmin && (
          <div className="mt-6">
            <ProductPricingManager />
          </div>
        )}
        
        {/* Template Manager Panel */}
        {showTemplateManager && (isAdmin || isManager) && (
          <div className="mt-6">
            <QuoteTemplateManager />
          </div>
        )}
        
        {/* Quote Preview Modal */}
        <QuotePreview
          open={showQuotePreview}
          onOpenChange={setShowQuotePreview}
          quote={quote}
          adminConfig={adminConfig}
          companySettings={companySettings}
          onPrintPDF={handleGeneratePDF}
        />
      </div>
    </div>
  );
};

export default QuoteCalculator;