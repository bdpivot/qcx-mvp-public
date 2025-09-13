import React, { useState, useReducer, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { validateEmail, sanitizeInput, validateNumericInput } from '@/lib/security';
import { calculateTax, formatCurrency } from '@/lib/formatters';
import { downloadPDFDocument, downloadHTMLDocument, generateQuoteHTML } from '@/lib/pdfUtils';
import { SignwellAPI } from '@/lib/signwell';
import { AdminSettings, defaultConfig, AdminConfig } from '@/components/AdminSettings';
import { ProductPricingManager } from '@/components/ProductPricingManager';
import { QuoteTemplateManager } from '@/components/QuoteTemplateManager';
import { QuotePreview } from '@/components/QuotePreview';
import { QuoteCustomerInfo } from '@/components/quote/QuoteCustomerInfo';
import { QuoteItemsTable } from '@/components/quote/QuoteItemsTable';
import { QuoteProductSelector } from '@/components/quote/QuoteProductSelector';
import { QuoteTemplateSelector } from '@/components/quote/QuoteTemplateSelector';
import { QuoteSummary } from '@/components/quote/QuoteSummary';
import { QuoteActions } from '@/components/quote/QuoteActions';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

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
      template.template_items.forEach((templateItem: any) => {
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

  const handleAddItem = (item: QuoteItem) => {
    dispatch({ type: 'ADD_ITEM', payload: item });
  };

  const handleUpdateItem = (id: string, updates: Partial<QuoteItem>) => {
    dispatch({ 
      type: 'UPDATE_ITEM', 
      payload: { id, updates } 
    });
  };

  const handleRemoveItem = (id: string) => {
    dispatch({ type: 'REMOVE_ITEM', payload: id });
    toast({
      title: "Item Removed",
      description: "Quote item has been removed.",
    });
  };

  const handleSendForSignature = async () => {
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

    toast({
      title: "E-Signature Feature",
      description: "E-signature functionality requires additional setup. Use Print/PDF for now.",
      variant: "default"
    });
  };

  const handlePreview = () => {
    setShowQuotePreview(true);
  };

  const handleReset = () => {
    dispatch({ type: 'RESET_QUOTE' });
    toast({
      title: "Quote Reset",
      description: "Quote has been cleared and reset.",
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent mb-2">
            MSP Quote Calculator
          </h1>
          <p className="text-muted-foreground">Professional quote generation system</p>
        </div>

        <Tabs defaultValue="quote" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="quote">Create Quote</TabsTrigger>
            <TabsTrigger value="templates">Templates & History</TabsTrigger>
          </TabsList>

          <TabsContent value="quote" className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Left Column - Customer Info & Summary */}
              <div className="space-y-6">
                <QuoteCustomerInfo
                  customerName={quote.customerName}
                  customerEmail={quote.customerEmail}
                  notes={quote.notes}
                  contractTerm={quote.contractTerm}
                  trialMonthlyAmount={quote.trialMonthlyAmount || 0}
                  bottomLineDiscount={quote.bottomLineDiscount || 0}
                  onCustomerInfoChange={(name, email) => 
                    dispatch({ type: 'SET_CUSTOMER_INFO', payload: { name, email } })
                  }
                  onNotesChange={(notes) => 
                    dispatch({ type: 'SET_NOTES', payload: notes })
                  }
                  onContractTermChange={(term) => 
                    dispatch({ type: 'SET_CONTRACT_TERM', payload: term })
                  }
                  onTrialAmountChange={(amount) => 
                    dispatch({ type: 'SET_TRIAL_AMOUNT', payload: amount })
                  }
                  onBottomDiscountChange={(discount) => 
                    dispatch({ type: 'SET_BOTTOM_DISCOUNT', payload: discount })
                  }
                />

                <QuoteSummary
                  subtotal={quote.subtotal}
                  tax={quote.tax}
                  total={quote.total}
                  itemCount={quote.items.length}
                  contractTerm={quote.contractTerm}
                  trialMonthlyAmount={quote.trialMonthlyAmount || 0}
                  bottomLineDiscount={quote.bottomLineDiscount || 0}
                />

                <QuoteActions
                  hasItems={quote.items.length > 0}
                  customerName={quote.customerName}
                  customerEmail={quote.customerEmail}
                  onGeneratePDF={handleGeneratePDF}
                  onPreview={handlePreview}
                  onSendForSignature={handleSendForSignature}
                  onReset={handleReset}
                  onShowAdminSettings={() => setShowAdminSettings(true)}
                  onShowProductPricing={() => setShowProductPricing(true)}
                  isAdmin={isAdmin}
                  isManager={isManager}
                  signwellEnabled={adminConfig.signwellConfig.enabled}
                />
              </div>

              {/* Right Column - Products & Items */}
              <div className="lg:col-span-2 space-y-6">
                <QuoteProductSelector
                  products={products}
                  categories={categories}
                  onAddItem={handleAddItem}
                />

                <QuoteItemsTable
                  items={quote.items}
                  onUpdateItem={handleUpdateItem}
                  onRemoveItem={handleRemoveItem}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="templates" className="space-y-6">
            <QuoteTemplateSelector
              templates={templates}
              recentQuotes={recentQuotes}
              onLoadTemplate={handleLoadTemplate}
              onLoadQuote={handleLoadQuote}
              onManageTemplates={() => setShowTemplateManager(true)}
              showTemplateManager={showTemplateManager}
              isAdmin={isAdmin}
            />
          </TabsContent>
        </Tabs>

        {/* Modals and Dialogs */}
        {showAdminSettings && (
          <AdminSettings
            config={adminConfig}
            onConfigChange={(newConfig) => {
              setAdminConfig(newConfig);
              localStorage.setItem('adminConfig', JSON.stringify(newConfig));
            }}
            onClose={() => setShowAdminSettings(false)}
          />
        )}

        {showProductPricing && (
          <ProductPricingManager
            onClose={() => setShowProductPricing(false)}
            onProductsUpdated={() => {
              fetchProducts();
              fetchCategories();
            }}
          />
        )}

        {showTemplateManager && (
          <QuoteTemplateManager
            onClose={() => setShowTemplateManager(false)}
            onTemplatesUpdated={fetchTemplates}
          />
        )}

        {showQuotePreview && (
          <QuotePreview
            quote={quote}
            adminConfig={adminConfig}
            companySettings={companySettings}
            open={showQuotePreview}
            onOpenChange={setShowQuotePreview}
            onPrint={(documentType) => handleGeneratePDF(documentType)}
          />
        )}
      </div>
    </div>
  );
};

export default QuoteCalculator;