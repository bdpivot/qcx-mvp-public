import React, { useState, useReducer } from 'react';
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
import { FileText, Calculator, Users, Server, Mail, Building, Download, Send, Percent } from 'lucide-react';

// Types
interface QuoteItem {
  id: string;
  category: string;
  productName: string;
  microsoftName?: string;
  quantity: number;
  unitPrice: number;
  total: number;
  description?: string;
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

function quoteReducer(state: Quote, action: QuoteAction): Quote {
  switch (action.type) {
    case 'SET_CUSTOMER_INFO':
      return {
        ...state,
        customerName: action.payload.name,
        customerEmail: action.payload.email
      };
    
    case 'ADD_ITEM':
      const newItems = [...state.items, action.payload];
      const subtotal = newItems.reduce((sum, item) => sum + item.total, 0);
      const tax = subtotal * 0.08; // 8% tax
      return {
        ...state,
        items: newItems,
        subtotal,
        tax,
        total: subtotal + tax
      };
    
    case 'UPDATE_ITEM':
      const updatedItems = state.items.map(item => 
        item.id === action.payload.id 
          ? { ...item, ...action.payload.updates, total: (action.payload.updates.quantity || item.quantity) * (action.payload.updates.unitPrice || item.unitPrice) }
          : item
      );
      const newSubtotal = updatedItems.reduce((sum, item) => sum + item.total, 0);
      const newTax = newSubtotal * 0.08;
      return {
        ...state,
        items: updatedItems,
        subtotal: newSubtotal,
        tax: newTax,
        total: newSubtotal + newTax
      };
    
    case 'REMOVE_ITEM':
      const filteredItems = state.items.filter(item => item.id !== action.payload);
      const filteredSubtotal = filteredItems.reduce((sum, item) => sum + item.total, 0);
      const filteredTax = filteredSubtotal * 0.08;
      return {
        ...state,
        items: filteredItems,
        subtotal: filteredSubtotal,
        tax: filteredTax,
        total: filteredSubtotal + filteredTax
      };
    
    case 'LOAD_TEMPLATE':
      const templateItems = action.payload.items.map(item => ({
        ...item,
        id: Math.random().toString(36).substr(2, 9),
        total: item.quantity * item.unitPrice
      }));
      const templateSubtotal = templateItems.reduce((sum, item) => sum + item.total, 0);
      const templateTax = templateSubtotal * 0.08;
      return {
        ...state,
        templateId: action.payload.id,
        items: templateItems,
        subtotal: templateSubtotal,
        tax: templateTax,
        total: templateSubtotal + templateTax
      };
    
    case 'SET_NOTES':
      return { ...state, notes: action.payload };
    
    case 'RESET_QUOTE':
      return { ...initialQuoteState, id: Math.random().toString(36).substr(2, 9) };
    
    default:
      return state;
  }
}

// Quick Quote Templates
const quoteTemplates: QuoteTemplate[] = [
  {
    id: 'template-20user',
    name: '20 User Network Package',
    description: 'Complete network solution for 20 users with mailboxes, devices, and support',
    defaultValues: {
      users: 20,
      mailboxes: 22,
      devices: 25,
      sites: 1,
      lightUserPercent: 30
    },
    items: [
      {
        category: 'Licensing',
        productName: 'NOAH Enterprise User License',
        microsoftName: 'Microsoft 365 Business Premium',
        quantity: 20,
        unitPrice: 22.00,
        description: 'Per user monthly license'
      },
      {
        category: 'Email',
        productName: 'NOAH Secure Email (50GB)',
        microsoftName: 'Exchange Online Plan 2',
        quantity: 22,
        unitPrice: 8.00,
        description: 'Mailbox with 50GB storage'
      },
      {
        category: 'Security',
        productName: 'NOAH Endpoint Protection',
        microsoftName: 'Microsoft Defender for Business',
        quantity: 25,
        unitPrice: 3.00,
        description: 'Device protection and monitoring'
      },
      {
        category: 'Support',
        productName: 'NOAH Premium Support',
        microsoftName: 'Microsoft Premier Support',
        quantity: 1,
        unitPrice: 250.00,
        description: 'Monthly support package'
      },
      {
        category: 'Infrastructure',
        productName: 'NOAH Site Management',
        microsoftName: 'Azure Site Recovery',
        quantity: 1,
        unitPrice: 150.00,
        description: 'Site monitoring and management'
      }
    ]
  },
  {
    id: 'template-50user',
    name: '50 User Enterprise Package',
    description: 'Enterprise solution for 50 users with advanced features',
    defaultValues: {
      users: 50,
      mailboxes: 55,
      devices: 60,
      sites: 2,
      lightUserPercent: 25
    },
    items: [
      {
        category: 'Licensing',
        productName: 'NOAH Enterprise User License',
        microsoftName: 'Microsoft 365 E3',
        quantity: 50,
        unitPrice: 32.00,
        description: 'Per user monthly license'
      },
      {
        category: 'Email',
        productName: 'NOAH Secure Email (100GB)',
        microsoftName: 'Exchange Online Plan 2',
        quantity: 55,
        unitPrice: 12.00,
        description: 'Mailbox with 100GB storage'
      },
      {
        category: 'Security',
        productName: 'NOAH Advanced Security Suite',
        microsoftName: 'Microsoft 365 E5 Security',
        quantity: 60,
        unitPrice: 12.00,
        description: 'Advanced threat protection'
      },
      {
        category: 'Support',
        productName: 'NOAH Enterprise Support',
        microsoftName: 'Microsoft Premier Support',
        quantity: 1,
        unitPrice: 750.00,
        description: 'Premium enterprise support'
      },
      {
        category: 'Infrastructure',
        productName: 'NOAH Multi-Site Management',
        microsoftName: 'Azure Site Recovery Premium',
        quantity: 2,
        unitPrice: 300.00,
        description: 'Multi-site monitoring and DR'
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

  generateQuotePDF(quote: Quote, showMicrosoftNames: boolean = false): void {
    const content = this.generateQuoteHTML(quote, showMicrosoftNames);
    this.openPrintWindow(content, `Quote-${quote.customerName || 'Draft'}`);
  }

  private generateQuoteHTML(quote: Quote, showMicrosoftNames: boolean): string {
    const productNameHeader = showMicrosoftNames ? 'Microsoft Product' : 'Product';
    
    // Sanitize all user inputs to prevent XSS
    const safeCustomerName = escapeHtml(quote.customerName || 'Draft Customer');
    const safeCustomerEmail = escapeHtml(quote.customerEmail || '');
    const safeCreatedDate = escapeHtml(quote.createdDate || new Date().toLocaleDateString());
    const safeNotes = escapeHtml(quote.notes || '');
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Quote - ${safeCustomerName}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .header { text-align: center; margin-bottom: 30px; }
          .customer-info { margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f5f5f5; }
          .total-section { margin-top: 20px; text-align: right; }
          .notes { margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>NOAH Technology Solutions</h1>
          <h2>Quote Proposal</h2>
        </div>
        
        <div class="customer-info">
          <p><strong>Customer:</strong> ${safeCustomerName}</p>
          <p><strong>Email:</strong> ${safeCustomerEmail}</p>
          <p><strong>Date:</strong> ${safeCreatedDate}</p>
        </div>

        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>${escapeHtml(productNameHeader)}</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${quote.items.map(item => `
              <tr>
                <td>${escapeHtml(item.category || '')}</td>
                <td>${escapeHtml(showMicrosoftNames ? (item.microsoftName || item.productName) : item.productName)}</td>
                <td>${validateNumericInput(item.quantity, 1)}</td>
                <td>$${validateNumericInput(item.unitPrice, 0).toFixed(2)}</td>
                <td>$${validateNumericInput(item.total, 0).toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="total-section">
          <p><strong>Subtotal: $${validateNumericInput(quote.subtotal, 0).toFixed(2)}</strong></p>
          <p><strong>Tax: $${validateNumericInput(quote.tax, 0).toFixed(2)}</strong></p>
          <p><strong>Total: $${validateNumericInput(quote.total, 0).toFixed(2)}</strong></p>
        </div>

        ${safeNotes ? `
          <div class="notes">
            <h3>Notes:</h3>
            <p>${safeNotes}</p>
          </div>
        ` : ''}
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
  const { toast } = useToast();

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

  const handleGeneratePDF = (showMicrosoftNames: boolean = false) => {
    if (quote.items.length === 0) {
      toast({
        title: "No Items",
        description: "Please add items to the quote before generating PDF.",
        variant: "destructive"
      });
      return;
    }

    pdfGenerator.generateQuotePDF(quote, showMicrosoftNames);
    toast({
      title: "PDF Generated",
      description: showMicrosoftNames ? "Microsoft Product Addendum generated." : "Quote PDF generated.",
    });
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
            NOAH Quote Calculator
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
                    <Label htmlFor="productName">NOAH Product Name</Label>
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
                  {quote.items.length} items • Total: ${quote.total.toFixed(2)}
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
                              ${item.total.toFixed(2)}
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
                          <div className="font-medium">${quote.subtotal.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">Tax (8%)</div>
                          <div className="font-medium">${quote.tax.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">Total</div>
                          <div className="text-xl font-bold text-primary">
                            ${quote.total.toFixed(2)}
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
                    <div className="flex gap-3">
                      <Button
                        onClick={() => handleGeneratePDF(false)}
                        className="flex-1"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Generate NOAH Quote
                      </Button>
                      <Button
                        onClick={() => handleGeneratePDF(true)}
                        variant="outline"
                        className="flex-1"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Microsoft Addendum
                      </Button>
                      <Button
                        onClick={() => dispatch({ type: 'RESET_QUOTE' })}
                        variant="outline"
                      >
                        Reset
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuoteCalculator;