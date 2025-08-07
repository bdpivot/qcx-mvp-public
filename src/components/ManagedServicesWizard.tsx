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
import type { 
  CompanyInfo, 
  Requirements, 
  BundleSelection, 
  ManagedServiceItem, 
  ManagedQuote, 
  DatabaseProduct, 
  WizardAction 
} from '@/types/managedServices';

// Simple reducer function
const quoteReducer = (state: ManagedQuote, action: WizardAction): ManagedQuote => {
  switch (action.type) {
    case 'UPDATE_QUANTITY': {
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
    case 'REMOVE_ITEM':
      const filtered = state.items.filter(item => item.id !== action.itemId);
      return {
        ...state,
        items: filtered,
        total: filtered.reduce((sum, item) => sum + item.total, 0)
      };
    case 'SET_QUOTE':
      return action.quote;
    default:
      return state;
  }
};

const initialQuote: ManagedQuote = {
  items: [],
  total: 0,
  margin: 0.3
};

export const ManagedServicesWizard: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [quote, dispatch] = useReducer(quoteReducer, initialQuote);
  const [databaseProducts, setDatabaseProducts] = useState<DatabaseProduct[]>([]);
  const { user } = useAuth();

  // Company Info Step
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>({
    name: '',
    contact: '',
    email: '',
    phone: '',
    address: ''
  });

  // Requirements Step
  const [requirements, setRequirements] = useState<Requirements>({
    users: 0,
    servers: 0,
    sites: 1,
    currentSetup: '',
    painPoints: ''
  });

  // Bundle Selection Step
  const [bundleSelection, setBundleSelection] = useState<BundleSelection>({
    selectedBundle: '',
    contractTerm: 12
  });

  // Additional products state
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);

  // Fetch database products on mount
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const { data, error } = await supabase
          .from('products')
          .select(`
            id, 
            name, 
            unit_price, 
            unit_cost,
            product_categories(name)
          `)
          .eq('is_active', true);
        
        if (error) throw error;
        
        const formattedData = data?.map(product => ({
          id: product.id,
          name: product.name,
          category_name: product.product_categories?.name || 'Uncategorized',
          unit_price: product.unit_price,
          unit_cost: product.unit_cost
        })) || [];
        
        setDatabaseProducts(formattedData);
      } catch (error) {
        console.error('Error fetching products:', error);
        toast({
          title: "Error",
          description: "Failed to load products",
          variant: "destructive"
        });
      }
    };

    fetchProducts();
  }, []);

  // Generate quote based on selections
  useEffect(() => {
    if (currentStep >= 5) {
      generateQuote();
    }
  }, [requirements, bundleSelection, selectedProducts, currentStep]);

  const generateQuote = () => {
    const items: ManagedServiceItem[] = [];

    // Base bundle items based on selection
    if (bundleSelection.selectedBundle === 'Essential') {
      items.push({
        id: 'essentials-monitoring',
        name: 'Essential Monitoring',
        category: 'Monitoring',
        quantity: requirements.servers,
        unitPrice: 25,
        cost: 15,
        total: 25 * requirements.servers
      });
    } else if (bundleSelection.selectedBundle === 'Professional') {
      items.push({
        id: 'pro-monitoring',
        name: 'Professional Monitoring',
        category: 'Monitoring',
        quantity: requirements.servers,
        unitPrice: 45,
        cost: 27,
        total: 45 * requirements.servers
      });
    } else if (bundleSelection.selectedBundle === 'Enterprise') {
      items.push({
        id: 'enterprise-monitoring',
        name: 'Enterprise Monitoring',
        category: 'Monitoring',
        quantity: requirements.servers,
        unitPrice: 75,
        cost: 45,
        total: 75 * requirements.servers
      });
    }

    // Add selected additional products
    selectedProducts.forEach(productId => {
      const product = databaseProducts.find(p => p.id === productId);
      if (product) {
        items.push({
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

    const total = items.reduce((sum, item) => sum + item.total, 0);
    
    dispatch({
      type: 'SET_QUOTE',
      quote: { items, total, margin: 0.3 }
    });
  };

  const handleUpdateQuantity = (itemId: string, newQuantity: number) => {
    dispatch({
      type: 'UPDATE_QUANTITY',
      itemId,
      quantity: newQuantity
    });
  };

  const handleSaveQuote = async () => {
    try {
      const quoteNumber = `MS-${Date.now()}`;
      
      const { error } = await supabase
        .from('quotes')
        .insert({
          quote_number: quoteNumber,
          company_name: companyInfo.name,
          contact_name: companyInfo.contact,
          contact_email: companyInfo.email,
          quote_data: JSON.parse(JSON.stringify({
            companyInfo,
            requirements,
            bundleSelection,
            items: quote.items
          })),
          total_amount: quote.total,
          status: 'draft',
          rep_id: user?.id
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Quote saved successfully"
      });
    } catch (error) {
      console.error('Error saving quote:', error);
      toast({
        title: "Error",
        description: "Failed to save quote",
        variant: "destructive"
      });
    }
  };

  const handleSendForSignature = async () => {
    try {
      const { error } = await supabase.functions.invoke('send-quote-for-signature', {
        body: {
          quote,
          companyInfo,
          userEmail: user?.email
        }
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Quote sent for signature"
      });
    } catch (error) {
      console.error('Error sending quote:', error);
      toast({
        title: "Error",
        description: "Failed to send quote for signature",
        variant: "destructive"
      });
    }
  };

  const nextStep = () => {
    if (isStepValid()) {
      setCurrentStep(prev => Math.min(prev + 1, 6));
    }
  };

  const prevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const isStepValid = (): boolean => {
    switch (currentStep) {
      case 1:
        return !!(companyInfo.name && companyInfo.contact && companyInfo.email);
      case 2:
        return requirements.users > 0 && requirements.servers > 0;
      case 3:
        return bundleSelection.selectedBundle !== '';
      default:
        return true;
    }
  };

  const stepTitles = [
    'Company Information',
    'Requirements Assessment',
    'Bundle Selection',
    'Additional Products',
    'Quantity Review',
    'Quote Generation'
  ];

  const stepIcons = [Building, Clipboard, Package, Plus, FileCheck, Send];

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="company-name">Company Name</Label>
              <Input
                id="company-name"
                value={companyInfo.name}
                onChange={(e) => setCompanyInfo(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter company name"
              />
            </div>
            <div>
              <Label htmlFor="contact-name">Contact Name</Label>
              <Input
                id="contact-name"
                value={companyInfo.contact}
                onChange={(e) => setCompanyInfo(prev => ({ ...prev, contact: e.target.value }))}
                placeholder="Enter contact name"
              />
            </div>
            <div>
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={companyInfo.email}
                onChange={(e) => setCompanyInfo(prev => ({ ...prev, email: e.target.value }))}
                placeholder="Enter email address"
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={companyInfo.phone}
                onChange={(e) => setCompanyInfo(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="Enter phone number"
              />
            </div>
            <div>
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={companyInfo.address}
                onChange={(e) => setCompanyInfo(prev => ({ ...prev, address: e.target.value }))}
                placeholder="Enter company address"
              />
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="users">Number of Users</Label>
              <Input
                id="users"
                type="number"
                value={requirements.users}
                onChange={(e) => setRequirements(prev => ({ ...prev, users: parseInt(e.target.value) || 0 }))}
                placeholder="Enter number of users"
              />
            </div>
            <div>
              <Label htmlFor="servers">Number of Servers</Label>
              <Input
                id="servers"
                type="number"
                value={requirements.servers}
                onChange={(e) => setRequirements(prev => ({ ...prev, servers: parseInt(e.target.value) || 0 }))}
                placeholder="Enter number of servers"
              />
            </div>
            <div>
              <Label htmlFor="sites">Number of Sites</Label>
              <Input
                id="sites"
                type="number"
                value={requirements.sites}
                onChange={(e) => setRequirements(prev => ({ ...prev, sites: parseInt(e.target.value) || 1 }))}
                placeholder="Enter number of sites"
              />
            </div>
            <div>
              <Label htmlFor="current-setup">Current IT Setup</Label>
              <Textarea
                id="current-setup"
                value={requirements.currentSetup}
                onChange={(e) => setRequirements(prev => ({ ...prev, currentSetup: e.target.value }))}
                placeholder="Describe your current IT setup"
              />
            </div>
            <div>
              <Label htmlFor="pain-points">Pain Points</Label>
              <Textarea
                id="pain-points"
                value={requirements.painPoints}
                onChange={(e) => setRequirements(prev => ({ ...prev, painPoints: e.target.value }))}
                placeholder="What challenges are you facing?"
              />
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            <div>
              <Label>Select Bundle</Label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
                {['Essential', 'Professional', 'Enterprise'].map((bundle) => (
                  <Card
                    key={bundle}
                    className={`cursor-pointer transition-colors ${
                      bundleSelection.selectedBundle === bundle 
                        ? 'border-primary bg-primary/10' 
                        : 'hover:border-primary/50'
                    }`}
                    onClick={() => setBundleSelection(prev => ({ ...prev, selectedBundle: bundle }))}
                  >
                    <CardHeader>
                      <CardTitle className="text-lg">{bundle}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        {bundle === 'Essential' && 'Basic monitoring and support'}
                        {bundle === 'Professional' && 'Enhanced monitoring with proactive support'}
                        {bundle === 'Enterprise' && 'Complete managed services solution'}
                      </p>
                      <div className="mt-2">
                        <Badge variant="secondary">
                          {bundle === 'Essential' && '$25/server/month'}
                          {bundle === 'Professional' && '$45/server/month'}
                          {bundle === 'Enterprise' && '$75/server/month'}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="contract-term">Contract Term (months)</Label>
              <Select
                value={bundleSelection.contractTerm.toString()}
                onValueChange={(value) => setBundleSelection(prev => ({ ...prev, contractTerm: parseInt(value) }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12">12 months</SelectItem>
                  <SelectItem value="24">24 months</SelectItem>
                  <SelectItem value="36">36 months</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-4">
            <div>
              <Label>Additional Products</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                {databaseProducts.map((product) => (
                  <Card
                    key={product.id}
                    className={`cursor-pointer transition-colors ${
                      selectedProducts.includes(product.id)
                        ? 'border-primary bg-primary/10'
                        : 'hover:border-primary/50'
                    }`}
                    onClick={() => {
                      setSelectedProducts(prev =>
                        prev.includes(product.id)
                          ? prev.filter(id => id !== product.id)
                          : [...prev, product.id]
                      );
                    }}
                  >
                    <CardHeader>
                      <CardTitle className="text-lg">{product.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">{product.category_name}</p>
                      <Badge variant="secondary" className="mt-2">
                        {formatCurrency(product.unit_price)}/month
                      </Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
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
            <Card>
              <CardHeader>
                <CardTitle>Quote Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Company</Label>
                      <p className="font-medium">{companyInfo.name}</p>
                    </div>
                    <div>
                      <Label>Contact</Label>
                      <p className="font-medium">{companyInfo.contact}</p>
                    </div>
                  </div>
                  <div>
                    <Label>Monthly Total</Label>
                    <p className="text-2xl font-bold text-primary">
                      {formatCurrency(quote.total)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleSaveQuote} variant="outline">
                      Save Quote
                    </Button>
                    <Button onClick={handleSendForSignature}>
                      Send for Signature
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );

      default:
        return null;
    }
  };

  const progress = (currentStep / 6) * 100;
  const StepIcon = stepIcons[currentStep - 1];

  return (
    <div className="max-w-4xl mx-auto p-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepIcon className="h-6 w-6 text-primary" />
            <div>
              <CardTitle>Managed Services Quote Wizard</CardTitle>
              <p className="text-sm text-muted-foreground">
                Step {currentStep} of 6: {stepTitles[currentStep - 1]}
              </p>
            </div>
          </div>
          <Progress value={progress} className="mt-4" />
        </CardHeader>
        <CardContent>
          {renderStepContent()}
          
          <div className="flex justify-between mt-6">
            <Button
              variant="outline"
              onClick={prevStep}
              disabled={currentStep === 1}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              onClick={nextStep}
              disabled={currentStep === 6 || !isStepValid()}
              className="flex items-center gap-2"
            >
              Next
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};