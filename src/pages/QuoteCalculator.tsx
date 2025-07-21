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
import { SignwellAPI, SignwellRequest, SignwellResponse } from '@/lib/signwell';
import { AdminSettings, defaultConfig, AdminConfig } from '@/components/AdminSettings';
import { FileText, Calculator, Users, Server, Mail, Building, Download, Send, Percent, Settings, Signature, PenTool } from 'lucide-react';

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
}

// Quote Reducer
type QuoteAction = 
  | { type: 'SET_CUSTOMER_INFO'; payload: { name: string; email: string } }
  | { type: 'ADD_ITEM'; payload: QuoteItem }
  | { type: 'UPDATE_ITEM'; payload: { id: string; updates: Partial<QuoteItem> } }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'LOAD_TEMPLATE'; payload: QuoteTemplate }
  | { type: 'SET_NOTES'; payload: string }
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
  notes: ''
};

function createQuoteReducer(adminConfig: AdminConfig) {
  return function quoteReducer(state: Quote, action: QuoteAction): Quote {
    const recalculateTotals = (items: QuoteItem[]) => {
      const subtotal = items.reduce((sum, item) => sum + item.total, 0);
      const tax = calculateTax(items, adminConfig.taxRate, adminConfig.nonTaxableCategories);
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
        const { subtotal, tax, total } = recalculateTotals(newItems);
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
        const updatedTotals = recalculateTotals(updatedItems);
        return {
          ...state,
          items: updatedItems,
          ...updatedTotals
        };
      
      case 'REMOVE_ITEM':
        const filteredItems = state.items.filter(item => item.id !== action.payload);
        const filteredTotals = recalculateTotals(filteredItems);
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
        const templateTotals = recalculateTotals(templateItems);
        return {
          ...state,
          templateId: action.payload.id,
          items: templateItems,
          ...templateTotals
        };
      
      case 'SET_NOTES':
        return { ...state, notes: action.payload };
      
      case 'RESET_QUOTE':
        return { ...initialQuoteState, id: Math.random().toString(36).substr(2, 9) };
      
      default:
        return state;
    }
  };
}

// Quick Quote Templates
const quoteTemplates: QuoteTemplate[] = [
  {
    id: 'template-managed-complete',
    name: 'Complete Managed Services Package',
    description: 'Full managed IT services with Complete Care and Core Protection',
    defaultValues: {
      users: 25,
      mailboxes: 25,
      devices: 30,
      sites: 1,
      lightUserPercent: 20
    },
    items: [
      {
        category: 'Managed Services',
        productName: 'Complete Care - Fully Managed IT Services',
        quantity: 25,
        unitPrice: 106.15,
        unitCost: 0,
        description: 'IT administration, help desk, virtual CIO, system monitoring, and cybersecurity',
        primaryVendor: 'Coopsys',
        pricingModel: 'per user',
        isManaged: true
      },
      {
        category: 'Security',
        productName: 'Core Protection Suite',
        quantity: 30,
        unitPrice: 16.00,
        unitCost: 7.25,
        description: 'Remote support and monitoring agent',
        primaryVendor: 'Multiple',
        pricingModel: 'per device',
        isManaged: true
      },
      {
        category: 'Email Security',
        productName: 'Email Security',
        quantity: 25,
        unitPrice: 5.00,
        unitCost: 2.48,
        description: 'Spam protection, AV, Encryption, 10 year retention',
        primaryVendor: 'Proofpoint',
        pricingModel: 'per mailbox',
        isManaged: true
      },
      {
        category: 'Microsoft 365',
        productName: 'Microsoft 365 Business Premium',
        quantity: 25,
        unitPrice: 26.40,
        unitCost: 21.12,
        description: 'Complete productivity suite',
        primaryVendor: 'Office 365',
        pricingModel: 'per mailbox',
        isProduct: true
      }
    ]
  },
  {
    id: 'template-security-focused',
    name: 'Enhanced Security Package',
    description: 'Security-focused package with Core Protection and advanced features',
    defaultValues: {
      users: 50,
      mailboxes: 50,
      devices: 60,
      sites: 2,
      lightUserPercent: 15
    },
    items: [
      {
        category: 'Security',
        productName: 'Core Protection Suite',
        quantity: 60,
        unitPrice: 16.00,
        unitCost: 7.25,
        description: 'Complete endpoint protection',
        primaryVendor: 'Multiple',
        pricingModel: 'per device',
        isManaged: true
      },
      {
        category: 'Security',
        productName: 'Endpoint Detection and Response',
        quantity: 60,
        unitPrice: 6.00,
        unitCost: 3.50,
        description: 'Advanced threat detection',
        primaryVendor: 'CW/SentinelOne',
        pricingModel: 'per device',
        isManaged: true
      },
      {
        category: 'Training',
        productName: 'SAFE - Security Awareness Training',
        quantity: 50,
        unitPrice: 1.60,
        unitCost: 0.79,
        description: 'User security training',
        primaryVendor: 'KnowBe4',
        pricingModel: 'per user',
        isManaged: true
      },
      {
        category: 'Security',
        productName: 'Dark Web Scanning',
        quantity: 2,
        unitPrice: 55.00,
        unitCost: 27.27,
        description: 'Domain monitoring',
        primaryVendor: 'Darkweb',
        pricingModel: 'per domain',
        isManaged: true
      },
      {
        category: 'Access Management',
        productName: 'Multi-Factor Authentication (Duo MFA)',
        quantity: 50,
        unitPrice: 4.00,
        unitCost: 2.40,
        description: 'Enhanced access security',
        primaryVendor: 'Duo',
        pricingModel: 'per user',
        isManaged: true
      }
    ]
  },
  {
    id: 'template-microsoft365',
    name: 'Microsoft 365 Enterprise Package',
    description: 'Complete Microsoft 365 solution with various license types',
    defaultValues: {
      users: 75,
      mailboxes: 75,
      devices: 75,
      sites: 1,
      lightUserPercent: 30
    },
    items: [
      {
        category: 'Microsoft 365',
        productName: 'Microsoft 365 E3',
        quantity: 50,
        unitPrice: 43.20,
        unitCost: 34.56,
        description: 'Enterprise productivity suite',
        primaryVendor: 'Office 365',
        pricingModel: 'per mailbox',
        isProduct: true
      },
      {
        category: 'Microsoft 365',
        productName: 'Microsoft 365 Business Premium',
        quantity: 25,
        unitPrice: 26.40,
        unitCost: 21.12,
        description: 'Business productivity suite',
        primaryVendor: 'Office 365',
        pricingModel: 'per mailbox',
        isProduct: true
      },
      {
        category: 'Backup',
        productName: 'Backup for Office 365',
        quantity: 75,
        unitPrice: 6.00,
        unitCost: 2.93,
        description: 'Office 365 data protection',
        primaryVendor: 'Skykick',
        pricingModel: 'per mailbox',
        isManaged: true
      },
      {
        category: 'Email Signatures',
        productName: 'Custom Signature for Office 365 - Pro',
        quantity: 75,
        unitPrice: 3.29,
        unitCost: 1.66,
        description: 'Professional email signatures',
        primaryVendor: 'Exclaimer',
        pricingModel: 'per mailbox',
        isProduct: true
      }
    ]
  }
];

// PDF Generator Class
class PDFGenerator {
  private static instance: PDFGenerator;
  
  static getInstance(): PDFGenerator {
    if (!PDFGenerator.instance) {
      PDFGenerator.instance = new PDFGenerator();
    }
    return PDFGenerator.instance;
  }

  generateQuotePDF(quote: Quote, documentType: 'order' | 'addendum', adminConfig: AdminConfig): void {
    const content = this.generateQuoteHTML(quote, documentType, adminConfig);
    const filename = documentType === 'order' ? 
      `Order-Form-${quote.customerName || 'Draft'}` : 
      `Microsoft-Addendum-${quote.customerName || 'Draft'}`;
    this.openPrintWindow(content, filename);
  }

  private generateQuoteHTML(quote: Quote, documentType: 'order' | 'addendum', adminConfig: AdminConfig): string {
    // Sanitize all user inputs to prevent XSS
    const safeCustomerName = escapeHtml(quote.customerName || 'Draft Customer');
    const safeCustomerEmail = escapeHtml(quote.customerEmail || '');
    const safeCreatedDate = escapeHtml(quote.createdDate || new Date().toLocaleDateString());
    const safeNotes = escapeHtml(quote.notes || '');
    
    // Separate items based on document type
    const { mspItems, microsoftItems } = separateMicrosoftProducts(quote.items);
    const itemsToShow = documentType === 'order' ? mspItems : microsoftItems;
    const documentTitle = documentType === 'order' ? 'Service Order Form' : 'Microsoft Products Addendum';
    
    const itemsSubtotal = itemsToShow.reduce((sum, item) => sum + item.total, 0);
    const itemsTax = calculateTax(itemsToShow, adminConfig.taxRate, adminConfig.nonTaxableCategories);
    const itemsTotal = itemsSubtotal + itemsTax;
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${documentTitle} - ${safeCustomerName}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.4; }
          .header { text-align: center; margin-bottom: 30px; }
          .customer-info { margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f5f5f5; }
          .total-section { margin-top: 20px; text-align: right; }
          .notes { margin-top: 20px; }
          .legal-section { margin-top: 30px; padding: 20px; background-color: #f9f9f9; border: 1px solid #ddd; }
          .signature-section { margin-top: 30px; padding: 20px; border: 2px solid #333; }
          .signature-box { border-bottom: 1px solid #333; height: 60px; margin: 10px 0; position: relative; }
          .signature-label { position: absolute; bottom: -20px; font-size: 12px; }
          .initial-box { border-bottom: 1px solid #333; height: 40px; width: 60px; display: inline-block; margin: 10px 20px 10px 0; position: relative; }
          .flex-signature { display: flex; justify-content: space-between; align-items: end; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>MSP Technology Solutions</h1>
          <h2>${documentTitle}</h2>
        </div>
        
        <div class="customer-info">
          <p><strong>Customer:</strong> ${safeCustomerName}</p>
          <p><strong>Email:</strong> ${safeCustomerEmail}</p>
          <p><strong>Date:</strong> ${safeCreatedDate}</p>
          <p><strong>Quote ID:</strong> ${escapeHtml(quote.id)}</p>
        </div>

        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Product/Service</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsToShow.map(item => `
              <tr>
                <td>${escapeHtml(item.category || '')}</td>
                <td>${escapeHtml(item.productName)}</td>
                <td>${formatNumber(validateNumericInput(item.quantity, 1))}</td>
                <td>${formatCurrency(validateNumericInput(item.unitPrice, 0))}</td>
                <td>${formatCurrency(validateNumericInput(item.total, 0))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="total-section">
          <p><strong>Subtotal: ${formatCurrency(itemsSubtotal)}</strong></p>
          <p><strong>Tax (${adminConfig.taxRate}%): ${formatCurrency(itemsTax)}</strong></p>
          <p><strong>Total: ${formatCurrency(itemsTotal)}</strong></p>
        </div>

        ${safeNotes ? `
          <div class="notes">
            <h3>Notes:</h3>
            <p>${safeNotes}</p>
          </div>
        ` : ''}

        <div class="legal-section">
          <h3>Terms and Conditions</h3>
          <p>${escapeHtml(adminConfig.legalLanguage.terms)}</p>
          
          <h4>Warranty Information</h4>
          <p>${escapeHtml(adminConfig.legalLanguage.warranty)}</p>
          
          <h4>Liability</h4>
          <p>${escapeHtml(adminConfig.legalLanguage.liability)}</p>
        </div>

        <div class="signature-section">
          <h3>Customer Authorization</h3>
          <p>By signing below, you acknowledge that you have read and agree to the terms and conditions outlined in this ${documentType === 'order' ? 'order form' : 'addendum'}.</p>
          
          <div class="flex-signature">
            <div style="flex: 1;">
              <div class="signature-box">
                <div class="signature-label">Customer Signature</div>
              </div>
            </div>
            <div style="flex: 1; margin-left: 40px;">
              <div class="signature-box">
                <div class="signature-label">Date</div>
              </div>
            </div>
          </div>
          
          <div style="margin-top: 20px;">
            <span>Initials: </span>
            <div class="initial-box">
              <div class="signature-label">Initial</div>
            </div>
            <span style="margin-left: 20px;">Print Name: _________________________________</span>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private openPrintWindow(content: string, filename: string): void {
    try {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        throw new Error('Popup blocked');
      }
      
      printWindow.document.write(content);
      printWindow.document.close();
      printWindow.focus();
      
      setTimeout(() => {
        printWindow.print();
      }, 250);
    } catch (error) {
      // Fallback: create downloadable HTML file
      const blob = new Blob([content], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }
}

const QuoteCalculator: React.FC = () => {
  const [adminConfig, setAdminConfig] = useState<AdminConfig>(() => {
    const saved = localStorage.getItem('adminConfig');
    return saved ? JSON.parse(saved) : defaultConfig;
  });
  
  const quoteReducer = createQuoteReducer(adminConfig);
  const [quote, dispatch] = useReducer(quoteReducer, { 
    ...initialQuoteState, 
    id: Math.random().toString(36).substr(2, 9) 
  });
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
  const { toast } = useToast();

  // Initialize Signwell API when config changes
  useEffect(() => {
    if (adminConfig.signwellConfig.enabled && adminConfig.signwellConfig.apiKey) {
      setSignwellAPI(new SignwellAPI({ apiKey: adminConfig.signwellConfig.apiKey }));
    } else {
      setSignwellAPI(null);
    }
  }, [adminConfig.signwellConfig]);

  const pdfGenerator = PDFGenerator.getInstance();

  const handleLoadTemplate = (template: QuoteTemplate) => {
    dispatch({ type: 'LOAD_TEMPLATE', payload: template });
    setLightUserPercent(template.defaultValues.lightUserPercent);
    
    toast({
      title: "Template Loaded",
      description: `${template.name} has been applied to your quote.`,
    });
  };

  const handleAddItem = () => {
    const sanitizedProductName = sanitizeInput(newItem.productName);
    const sanitizedMicrosoftName = sanitizeInput(newItem.microsoftName);
    const sanitizedDescription = sanitizeInput(newItem.description);
    const validatedQuantity = validateNumericInput(newItem.quantity, 1);
    const validatedUnitPrice = validateNumericInput(newItem.unitPrice, 0);
    
    if (!newItem.category || !sanitizedProductName || validatedUnitPrice <= 0) {
      toast({
        title: "Invalid Item",
        description: "Please fill in all required fields with valid values.",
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
      total: validatedQuantity * validatedUnitPrice,
      description: sanitizedDescription
    };

    dispatch({ type: 'ADD_ITEM', payload: item });
    
    // Reset form
    setNewItem({
      category: '',
      productName: '',
      microsoftName: '',
      quantity: 1,
      unitPrice: 0,
      description: ''
    });

    toast({
      title: "Item Added",
      description: "Quote item has been added successfully.",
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

  const handleGeneratePDF = (documentType: 'order' | 'addendum') => {
    if (quote.items.length === 0) {
      toast({
        title: "No Items",
        description: "Please add items to the quote before generating PDF.",
        variant: "destructive"
      });
      return;
    }

    const { mspItems, microsoftItems } = separateMicrosoftProducts(quote.items);
    const itemsToCheck = documentType === 'order' ? mspItems : microsoftItems;
    
    if (itemsToCheck.length === 0) {
      toast({
        title: "No Items",
        description: `No ${documentType === 'order' ? 'MSP services' : 'Microsoft products'} found in this quote.`,
        variant: "destructive"
      });
      return;
    }

    pdfGenerator.generateQuotePDF(quote, documentType, adminConfig);
    toast({
      title: "PDF Generated",
      description: documentType === 'order' ? "Order Form generated." : "Microsoft Addendum generated.",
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
      // Generate PDF content as base64
      const htmlContent = pdfGenerator['generateQuoteHTML'](quote, documentType, adminConfig);
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const reader = new FileReader();
      
      reader.onload = async () => {
        const base64Content = reader.result as string;
        
        const signwellRequest: SignwellRequest = {
          name: `${documentType === 'order' ? 'Service Order' : 'Microsoft Addendum'} - ${quote.customerName}`,
          message: `Please review and sign this ${documentType === 'order' ? 'service order form' : 'Microsoft products addendum'}.`,
          documents: [{
            name: `${documentType}-${quote.customerName}.pdf`,
            content: base64Content.split(',')[1], // Remove data:text/html;base64, prefix
            fields: SignwellAPI.createQuoteSigningFields()
          }],
          recipients: [{
            name: quote.customerName,
            email: quote.customerEmail,
            role: 'signer',
            order: 1
          }],
          options: {
            webhook_url: adminConfig.signwellConfig.webhookUrl || undefined,
            test_mode: false
          }
        };

        const response = await signwellAPI.createSigningRequest(signwellRequest);
        
        toast({
          title: "Document Sent for Signature",
          description: `${quote.customerName} will receive an email with the signing link.`,
        });

        // Optionally open the signing URL
        if (response.signing_url) {
          window.open(response.signing_url, '_blank');
        }
      };
      
      reader.readAsDataURL(blob);
    } catch (error) {
      toast({
        title: "Error Sending Document",
        description: "Failed to send document for signature. Please try again.",
        variant: "destructive"
      });
      console.error('Signwell error:', error);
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
                {quoteTemplates.map((template) => (
                  <Button
                    key={template.id}
                    variant="outline"
                    className="w-full justify-start h-auto p-4"
                    onClick={() => handleLoadTemplate(template)}
                  >
                    <div className="text-left">
                      <div className="font-medium">{template.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {template.description}
                      </div>
                      <div className="flex gap-2 mt-2">
                        <Badge variant="secondary" className="text-xs">
                          <Users className="h-3 w-3 mr-1" />
                          {template.defaultValues.users} users
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          <Mail className="h-3 w-3 mr-1" />
                          {template.defaultValues.mailboxes} mailboxes
                        </Badge>
                      </div>
                    </div>
                  </Button>
                ))}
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
                      value={newItem.category}
                      onValueChange={(value) => setNewItem({ ...newItem, category: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Licensing">Licensing</SelectItem>
                        <SelectItem value="Email">Email</SelectItem>
                        <SelectItem value="Security">Security</SelectItem>
                        <SelectItem value="Support">Support</SelectItem>
                        <SelectItem value="Infrastructure">Infrastructure</SelectItem>
                        <SelectItem value="Hardware">Hardware</SelectItem>
                        <SelectItem value="Training">Training</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="productName">Product Name</Label>
                    <Input
                      id="productName"
                      value={newItem.productName}
                      onChange={(e) => setNewItem({ ...newItem, productName: sanitizeInput(e.target.value) })}
                      placeholder="Product name"
                    />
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
                    {quote.items.map((item, index) => (
                      <div key={item.id} className="border rounded-lg p-4">
                        <div className="grid md:grid-cols-5 gap-4 items-center">
                          <div>
                            <Badge variant="outline">{item.category}</Badge>
                            <div className="font-medium mt-1">{item.productName}</div>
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
                    ))}

                    <Separator />

                    {/* Quote Summary */}
                    <div className="bg-muted/50 rounded-lg p-4">
                      <div className="grid grid-cols-3 gap-4 text-right">
                        <div>
                          <div className="text-sm text-muted-foreground">Subtotal</div>
                          <div className="font-medium">{formatCurrency(quote.subtotal)}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">Tax ({adminConfig.taxRate}%)</div>
                          <div className="font-medium">{formatCurrency(quote.tax)}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">Total</div>
                          <div className="text-xl font-bold text-primary">
                            {formatCurrency(quote.total)}
                          </div>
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
                      
                      {signwellAPI && (
                        <>
                          <Button
                            onClick={() => handleSendForSignature('order')}
                            className="flex items-center gap-2"
                            variant="secondary"
                          >
                            <Signature className="h-4 w-4" />
                            Sign Order
                          </Button>
                          <Button
                            onClick={() => handleSendForSignature('addendum')}
                            variant="outline"
                            className="flex items-center gap-2"
                          >
                            <PenTool className="h-4 w-4" />
                            Sign Addendum
                          </Button>
                        </>
                      )}
                      
                      <Button
                        onClick={() => dispatch({ type: 'RESET_QUOTE' })}
                        variant="outline"
                        className="col-span-2 lg:col-span-1"
                      >
                        Reset Quote
                      </Button>
                      
                      <Button
                        onClick={() => setShowAdminSettings(!showAdminSettings)}
                        variant="ghost"
                        className="col-span-2 lg:col-span-1 flex items-center gap-2"
                      >
                        <Settings className="h-4 w-4" />
                        Admin Settings
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
        
        {/* Admin Settings Panel */}
        {showAdminSettings && (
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
      </div>
    </div>
  );
};

export default QuoteCalculator;