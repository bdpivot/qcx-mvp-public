
import React, { useState, useReducer, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, ArrowRight, Building, Clipboard, Package, Plus, FileCheck, Send } from "lucide-react";
import { QuantityReviewStep } from './QuantityReviewStep';
import { formatCurrency } from "@/lib/formatters";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";

// Simplified interfaces
interface CompanyInfo {
  name: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
}

interface Requirements {
  users: number;
  servers: number;
  sites: number;
  currentSetup: string;
  painPoints: string;
}

interface BundleSelection {
  selectedBundle: string;
  contractTerm: number;
}

interface ManagedServiceItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  cost: number;
  total: number;
  setupFee?: number;
}

interface ManagedQuote {
  items: ManagedServiceItem[];
  total: number;
  margin: number;
}

interface DatabaseProduct {
  id: string;
  name: string;
  category_name: string;
  unit_price: number;
  unit_cost: number;
}

// Simplified action types
type UpdateQuantityAction = {
  type: 'UPDATE_ITEM_QUANTITY';
  itemId: string;
  quantity: number;
};

type AddItemAction = {
  type: 'ADD_ITEM';
  item: ManagedServiceItem;
};

type RemoveItemAction = {
  type: 'REMOVE_ITEM';
  itemId: string;
};

type SetQuoteAction = {
  type: 'SET_QUOTE';
  quote: ManagedQuote;
};

type QuoteAction = UpdateQuantityAction | AddItemAction | RemoveItemAction | SetQuoteAction;

// Simplified reducer
function quoteReducer(state: ManagedQuote, action: QuoteAction): ManagedQuote {
  switch (action.type) {
    case 'UPDATE_ITEM_QUANTITY': {
      const updatedItems = state.items.map(item => {
        if (item.id === action.itemId) {
          const newTotal = (item.unitPrice * action.quantity) + (item.setupFee || 0);
          return { ...item, quantity: action.quantity, total: newTotal };
        }
        return item;
      });
      const newTotal = updatedItems.reduce((sum, item) => sum + item.total, 0);
      return { ...state, items: updatedItems, total: newTotal };
    }
    
    case 'ADD_ITEM':
      return {
        ...state,
        items: [...state.items, action.item],
        total: state.total + action.item.total
      };
    
    case 'REMOVE_ITEM': {
      const filteredItems = state.items.filter(item => item.id !== action.itemId);
      return {
        ...state,
        items: filteredItems,
        total: filteredItems.reduce((sum, item) => sum + item.total, 0)
      };
    }
    
    case 'SET_QUOTE':
      return action.quote;
    
    default:
      return state;
  }
}

const initialQuote: ManagedQuote = {
  items: [],
  total: 0,
  margin: 0.3
};

export const ManagedServicesWizard: React.FC = () => {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [quote, dispatch] = useReducer(quoteReducer, initialQuote);
  const [databaseProducts, setDatabaseProducts] = useState<DatabaseProduct[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>({
    name: '',
    contact: '',
    email: '',
    phone: '',
    address: ''
  });

  const [requirements, setRequirements] = useState<Requirements>({
    users: 0,
    servers: 0,
    sites: 1,
    currentSetup: '',
    painPoints: ''
  });

  const [bundleSelection, setBundleSelection] = useState<BundleSelection>({
    selectedBundle: '',
    contractTerm: 12
  });

  const [additionalProducts, setAdditionalProducts] = useState<string[]>([]);

  // Load products on mount
  useEffect(() => {
    const loadProducts = async () => {
      setIsLoading(true);
      try {
        const { data: products, error } = await supabase
          .from('products')
          .select('*')
          .eq('active', true);

        if (error) throw error;

        const formattedProducts: DatabaseProduct[] = products?.map((p: any) => ({
          id: p.id,
          name: p.name,
          category_name: 'General',
          unit_price: p.unit_price || 0,
          unit_cost: p.unit_cost || 0
        })) || [];

        setDatabaseProducts(formattedProducts);
      } catch (error) {
        console.error('Error loading products:', error);
        toast({
          title: "Error",
          description: "Failed to load product catalog",
          variant: "destructive"
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadProducts();
  }, []);

  // Generate quote based on selections
  useEffect(() => {
    if (currentStep >= 4 && requirements.users > 0) {
      generateQuote();
    }
  }, [currentStep, requirements, bundleSelection, additionalProducts]);

  const generateQuote = () => {
    const newItems: ManagedServiceItem[] = [];

    // Base bundle items
    if (bundleSelection.selectedBundle === 'noah_complete') {
      newItems.push({
        id: 'noah_complete',
        name: 'NOAH Complete Care Bundle',
        category: 'Management',
        quantity: requirements.users,
        unitPrice: 150,
        cost: 100,
        total: requirements.users * 150
      });
    } else if (bundleSelection.selectedBundle === 'core_protection') {
      newItems.push({
        id: 'core_protection',
        name: 'Core Protection Suite',
        category: 'Security',
        quantity: requirements.users,
        unitPrice: 75,
        cost: 50,
        total: requirements.users * 75
      });
    }

    // Server management
    if (requirements.servers > 0) {
      newItems.push({
        id: 'server_management',
        name: 'Server Management',
        category: 'Infrastructure',
        quantity: requirements.servers,
        unitPrice: 250,
        cost: 150,
        total: requirements.servers * 250
      });
    }

    // Site connectivity
    if (requirements.sites > 1) {
      newItems.push({
        id: 'site_connectivity',
        name: 'Multi-Site Connectivity',
        category: 'Networking',
        quantity: requirements.sites - 1,
        unitPrice: 200,
        cost: 120,
        total: (requirements.sites - 1) * 200
      });
    }

    // Additional products
    additionalProducts.forEach(productId => {
      const product = databaseProducts.find(p => p.id === productId);
      if (product) {
        newItems.push({
          id: product.id,
          name: product.name,
          category: product.category_name,
          quantity: 1,
          unitPrice: product.unit_price,
          cost: product.unit_cost,
          total: product.unit_price
        });
      }
    });

    const total = newItems.reduce((sum, item) => sum + item.total, 0);
    
    dispatch({
      type: 'SET_QUOTE',
      quote: {
        items: newItems,
        total,
        margin: 0.3
      }
    });
  };

  const handleUpdateQuantity = (itemId: string, newQuantity: number) => {
    dispatch({
      type: 'UPDATE_ITEM_QUANTITY',
      itemId,
      quantity: newQuantity
    });
  };

  const handleSaveQuote = async () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to save quotes",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      const quoteData = {
        company_name: companyInfo.name,
        contact_name: companyInfo.contact,
        contact_email: companyInfo.email,
        contact_phone: companyInfo.phone,
        quote_data: JSON.stringify({
          items: quote.items,
          requirements,
          bundle_selection: bundleSelection,
          additional_products: additionalProducts,
          total: quote.total
        }),
        total_amount: quote.total,
        quote_number: `Q-${Date.now()}`,
        created_by: user.id,
        esign_status: 'draft'
      };

      const { data, error } = await supabase
        .from('quotes')
        .insert([quoteData])
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Quote Saved",
        description: `Quote #${data.id} has been saved successfully`,
        variant: "default"
      });

      return data.id;
    } catch (error) {
      console.error('Error saving quote:', error);
      toast({
        title: "Error",
        description: "Failed to save quote",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendForSignature = async () => {
    const quoteId = await handleSaveQuote();
    if (!quoteId) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-quote-for-signature', {
        body: {
          quoteId,
          recipientEmail: companyInfo.email,
          recipientName: companyInfo.contact
        }
      });

      if (error) throw error;

      toast({
        title: "Quote Sent",
        description: "Quote has been sent for electronic signature",
        variant: "default"
      });
    } catch (error) {
      console.error('Error sending quote:', error);
      toast({
        title: "Error",
        description: "Failed to send quote for signature",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const nextStep = () => {
    if (currentStep < 6) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const isStepValid = () => {
    switch (currentStep) {
      case 1:
        return companyInfo.name && companyInfo.contact && companyInfo.email;
      case 2:
        return requirements.users > 0;
      case 3:
        return bundleSelection.selectedBundle;
      case 4:
      case 5:
      case 6:
        return true;
      default:
        return false;
    }
  };

  const stepTitles = [
    'Company Information',
    'Requirements Assessment',
    'Bundle Selection',
    'Additional Products',
    'Review & Adjust Quantities',
    'Generate Quote'
  ];

  const stepIcons = [Building, Clipboard, Package, Plus, FileCheck, Send];

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="company-name">Company Name *</Label>
                <Input
                  id="company-name"
                  value={companyInfo.name}
                  onChange={(e) => setCompanyInfo({...companyInfo, name: e.target.value})}
                  placeholder="Enter company name"
                />
              </div>
              <div>
                <Label htmlFor="contact-name">Primary Contact *</Label>
                <Input
                  id="contact-name"
                  value={companyInfo.contact}
                  onChange={(e) => setCompanyInfo({...companyInfo, contact: e.target.value})}
                  placeholder="Enter contact name"
                />
              </div>
              <div>
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  value={companyInfo.email}
                  onChange={(e) => setCompanyInfo({...companyInfo, email: e.target.value})}
                  placeholder="Enter email address"
                />
              </div>
              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  value={companyInfo.phone}
                  onChange={(e) => setCompanyInfo({...companyInfo, phone: e.target.value})}
                  placeholder="Enter phone number"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="address">Company Address</Label>
              <Textarea
                id="address"
                value={companyInfo.address}
                onChange={(e) => setCompanyInfo({...companyInfo, address: e.target.value})}
                placeholder="Enter company address"
                rows={3}
              />
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="users">Number of Users *</Label>
                <Input
                  id="users"
                  type="number"
                  min="1"
                  value={requirements.users}
                  onChange={(e) => setRequirements({...requirements, users: parseInt(e.target.value) || 0})}
                  placeholder="Enter number of users"
                />
              </div>
              <div>
                <Label htmlFor="servers">Number of Servers</Label>
                <Input
                  id="servers"
                  type="number"
                  min="0"
                  value={requirements.servers}
                  onChange={(e) => setRequirements({...requirements, servers: parseInt(e.target.value) || 0})}
                  placeholder="Enter number of servers"
                />
              </div>
              <div>
                <Label htmlFor="sites">Number of Sites</Label>
                <Input
                  id="sites"
                  type="number"
                  min="1"
                  value={requirements.sites}
                  onChange={(e) => setRequirements({...requirements, sites: parseInt(e.target.value) || 1})}
                  placeholder="Enter number of sites"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="current-setup">Current IT Setup</Label>
              <Textarea
                id="current-setup"
                value={requirements.currentSetup}
                onChange={(e) => setRequirements({...requirements, currentSetup: e.target.value})}
                placeholder="Describe your current IT infrastructure"
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="pain-points">Current Pain Points</Label>
              <Textarea
                id="pain-points"
                value={requirements.painPoints}
                onChange={(e) => setRequirements({...requirements, painPoints: e.target.value})}
                placeholder="What challenges are you facing with your current setup?"
                rows={3}
              />
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className={`cursor-pointer transition-all ${bundleSelection.selectedBundle === 'noah_complete' ? 'ring-2 ring-primary' : ''}`}
                    onClick={() => setBundleSelection({...bundleSelection, selectedBundle: 'noah_complete'})}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Checkbox checked={bundleSelection.selectedBundle === 'noah_complete'} />
                    NOAH Complete Care
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-2xl font-bold">{formatCurrency(150)} <span className="text-sm font-normal">per user/month</span></p>
                    <ul className="text-sm space-y-1">
                      <li>• 24/7 Security Monitoring</li>
                      <li>• Endpoint Protection</li>
                      <li>• Cloud Backup & Recovery</li>
                      <li>• Help Desk Support</li>
                      <li>• Network Management</li>
                      <li>• Compliance Reporting</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <Card className={`cursor-pointer transition-all ${bundleSelection.selectedBundle === 'core_protection' ? 'ring-2 ring-primary' : ''}`}
                    onClick={() => setBundleSelection({...bundleSelection, selectedBundle: 'core_protection'})}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Checkbox checked={bundleSelection.selectedBundle === 'core_protection'} />
                    Core Protection Suite
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-2xl font-bold">{formatCurrency(75)} <span className="text-sm font-normal">per user/month</span></p>
                    <ul className="text-sm space-y-1">
                      <li>• Endpoint Protection</li>
                      <li>• Basic Monitoring</li>
                      <li>• Email Security</li>
                      <li>• Remote Support</li>
                      <li>• Monthly Reports</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div>
              <Label htmlFor="contract-term">Contract Term</Label>
              <Select value={bundleSelection.contractTerm.toString()} 
                      onValueChange={(value) => setBundleSelection({...bundleSelection, contractTerm: parseInt(value)})}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12">12 Months</SelectItem>
                  <SelectItem value="24">24 Months (5% discount)</SelectItem>
                  <SelectItem value="36">36 Months (10% discount)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-4">
            <div className="text-center">
              <h3 className="text-lg font-semibold mb-2">Optional Add-On Services</h3>
              <p className="text-muted-foreground">Select any additional services you'd like to include</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {databaseProducts.map(product => (
                <Card key={product.id} 
                      className={`cursor-pointer transition-all ${additionalProducts.includes(product.id) ? 'ring-2 ring-primary' : ''}`}
                      onClick={() => {
                        setAdditionalProducts(prev => 
                          prev.includes(product.id) 
                            ? prev.filter(id => id !== product.id)
                            : [...prev, product.id]
                        );
                      }}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Checkbox checked={additionalProducts.includes(product.id)} />
                      {product.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="font-semibold">{formatCurrency(product.unit_price)}/month</p>
                    <Badge variant="secondary" className="mt-1">{product.category_name}</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        );

      case 5:
        return (
          <QuantityReviewStep
            quote={quote}
            databaseProducts={databaseProducts}
            onUpdateQuantity={handleUpdateQuantity}
          />
        );

      case 6:
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h3 className="text-2xl font-bold mb-2">Quote Summary</h3>
              <p className="text-muted-foreground">Review your customized managed services quote</p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Customer Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <strong>Company:</strong> {companyInfo.name}
                  </div>
                  <div>
                    <strong>Contact:</strong> {companyInfo.contact}
                  </div>
                  <div>
                    <strong>Email:</strong> {companyInfo.email}
                  </div>
                  <div>
                    <strong>Phone:</strong> {companyInfo.phone}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Service Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {quote.items.map(item => (
                    <div key={item.id} className="flex justify-between items-center p-2 border rounded">
                      <div>
                        <span className="font-medium">{item.name}</span>
                        <div className="text-sm text-muted-foreground">
                          Quantity: {item.quantity} × {formatCurrency(item.unitPrice)}
                        </div>
                      </div>
                      <span className="font-semibold">{formatCurrency(item.total)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-primary/5">
              <CardContent className="pt-6">
                <div className="flex justify-between items-center text-xl font-bold">
                  <span>Total Monthly Investment:</span>
                  <span>{formatCurrency(quote.total)}</span>
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  Contract Term: {bundleSelection.contractTerm} months
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-4">
              <Button onClick={handleSaveQuote} disabled={isSaving} className="flex-1">
                {isSaving ? 'Saving...' : 'Save Quote'}
              </Button>
              <Button onClick={handleSendForSignature} disabled={isLoading || isSaving} className="flex-1">
                {isLoading ? 'Sending...' : 'Send for E-Signature'}
              </Button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Managed Services Quote Wizard</h1>
        <p className="text-muted-foreground">
          Create a customized managed services proposal for your client
        </p>
      </div>

      <div className="space-y-4">
        <Progress value={(currentStep / 6) * 100} className="w-full" />
        
        <div className="flex justify-between text-xs">
          {stepTitles.map((title, index) => {
            const StepIcon = stepIcons[index];
            return (
              <div key={index} className={`flex flex-col items-center ${currentStep === index + 1 ? 'text-primary' : 'text-muted-foreground'}`}>
                <StepIcon className="w-4 h-4 mb-1" />
                <span className="hidden sm:block">{title}</span>
              </div>
            );
          })}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {React.createElement(stepIcons[currentStep - 1], { className: "w-5 h-5" })}
            Step {currentStep}: {stepTitles[currentStep - 1]}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {renderStepContent()}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={prevStep}
          disabled={currentStep === 1}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Previous
        </Button>
        
        <Button
          onClick={nextStep}
          disabled={currentStep === 6 || !isStepValid()}
          className="flex items-center gap-2"
        >
          Next
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};
