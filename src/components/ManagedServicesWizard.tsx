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
import { ArrowLeft, ArrowRight, Building, Clipboard, Package, Plus, FileCheck, Send, List, Grid } from "lucide-react";
import { QuantityReviewStep } from './QuantityReviewStep';
import { formatCurrency } from "@/lib/formatters";
import { getDisplayName, groupItemsByCategory, getCategoryTotals, loadDetailLevelPreference, saveDetailLevelPreference } from '@/lib/quoteDisplayUtils';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import type { AdminConfig } from './AdminSettings';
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
  const [clientTypes, setClientTypes] = useState<Array<{ id: string; name: string }>>([]);
  const [packages, setPackages] = useState<Array<{ id: string; name: string; description: string | null; client_type_id: string | null }>>([]);
  const [selectedClientTypeId, setSelectedClientTypeId] = useState<string>('');
  const [packageItems, setPackageItems] = useState<Array<any>>([]);
  const [savedQuoteId, setSavedQuoteId] = useState<string | null>(null);
  const [showDetailLevel, setShowDetailLevel] = useState(loadDetailLevelPreference());
  const { user, profile } = useAuth();

  // Get admin config to check if discovery fields should be shown
  const [adminConfig, setAdminConfig] = useState<AdminConfig>({
    taxRate: 8.0,
    nonTaxableCategories: ['Support', 'Training'],
    contractTerm: '36',
    legalLanguage: {
      terms: '',
      warranty: '',
      liability: ''
    },
    signwellConfig: {
      apiKey: '',
      webhookUrl: '',
      enabled: false
    },
    wizardSettings: {
      showDiscoveryFields: false
    },
    approvalSettings: {
      enabled: true,
      threshold: 5000
    },
    orderFormGraphic: {
      url: '',
      file: null
    }
  });

  // Load admin config on mount
  useEffect(() => {
    const config = localStorage.getItem('adminConfig');
    if (config) {
      setAdminConfig(JSON.parse(config));
    }
  }, []);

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

// Fetch reference data on mount
useEffect(() => {
  const fetchAll = async () => {
    try {
      const [productsRes, clientTypesRes, packagesRes] = await Promise.all([
        supabase
          .from('products')
          .select(`
            id,
            name,
            unit_price,
            unit_cost,
            product_categories(name)
          `)
          .eq('is_active', true),
        supabase
          .from('client_types')
          .select('id, name')
          .eq('is_active', true),
        supabase
          .from('packages')
          .select('id, name, description, client_type_id, is_active')
          .eq('is_active', true),
      ]);

      if (productsRes.error) throw productsRes.error;
      if (clientTypesRes.error) throw clientTypesRes.error;
      if (packagesRes.error) throw packagesRes.error;

      const formattedProducts = productsRes.data?.map((product) => ({
        id: product.id,
        name: product.name,
        category_name: product.product_categories?.name || 'Uncategorized',
        unit_price: Number(product.unit_price ?? 0),
        unit_cost: Number(product.unit_cost ?? 0),
      })) || [];

      setDatabaseProducts(formattedProducts);
      setClientTypes((clientTypesRes.data || []).map((ct) => ({ id: ct.id, name: ct.name })));
      setPackages((packagesRes.data || []).map((p) => ({ id: p.id, name: p.name, description: p.description, client_type_id: p.client_type_id })));
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load reference data',
        variant: 'destructive',
      });
    }
  };

  fetchAll();
}, []);

// Auto-generate quote when reaching review steps
useEffect(() => {
  if (currentStep >= 5) {
    generateQuote();
  }
}, [requirements, bundleSelection, selectedProducts, currentStep, packageItems]);

// Load package items when a package is selected
useEffect(() => {
  const loadPackageItems = async () => {
    if (!bundleSelection.selectedBundle) {
      setPackageItems([]);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('package_items')
        .select('id, product_id, is_required, quantity_multiplier, fixed_quantity, setup_fee, quantity_source')
        .eq('package_id', bundleSelection.selectedBundle);
      if (error) throw error;
      setPackageItems(data || []);
    } catch (e) {
      console.error('Failed to load package items', e);
      toast({ title: 'Error', description: 'Failed to load package items', variant: 'destructive' });
    }
  };
  loadPackageItems();
}, [bundleSelection.selectedBundle]);

const generateQuote = () => {
  const items: ManagedServiceItem[] = [];

  // 1) Include required package items
  packageItems.filter((pi) => pi.is_required).forEach((pi) => {
    const product = databaseProducts.find((p) => p.id === pi.product_id);
    if (!product) return;

    const multiplier = Number(pi.quantity_multiplier ?? 1) || 1;
    let quantity = 0;
    if (pi.fixed_quantity !== null && pi.fixed_quantity !== undefined) {
      quantity = Number(pi.fixed_quantity);
    } else {
      const source = String(pi.quantity_source || 'users');
      const base = source === 'servers' ? requirements.servers : source === 'sites' ? requirements.sites : requirements.users;
      quantity = Math.max(0, Math.round(base * multiplier));
    }

    const unitPrice = Number(product.unit_price ?? 0);
    const setupFee = pi.setup_fee ? Number(pi.setup_fee) : 0;
    const total = unitPrice * quantity + setupFee;

    items.push({
      id: product.id,
      name: product.name,
      category: product.category_name,
      quantity,
      unitPrice,
      cost: Number(product.unit_cost ?? 0),
      total,
      setupFee,
    });
  });

  // 2) Additional selected products
  selectedProducts.forEach((productId) => {
    // Avoid duplicates if already included from package
    if (items.some((i) => i.id === productId)) return;
    const product = databaseProducts.find((p) => p.id === productId);
    if (product) {
      items.push({
        id: product.id,
        name: product.name,
        category: product.category_name,
        quantity: 1,
        unitPrice: Number(product.unit_price ?? 0),
        cost: Number(product.unit_cost ?? 0),
        total: Number(product.unit_price ?? 0),
      });
    }
  });

  const total = items.reduce((sum, item) => sum + item.total, 0);
  dispatch({ type: 'SET_QUOTE', quote: { items, total, margin: 0.3 } });
};

  const toggleDetailLevel = () => {
    const newDetailLevel = !showDetailLevel;
    setShowDetailLevel(newDetailLevel);
    saveDetailLevelPreference(newDetailLevel);
    toast({
      title: "Display Updated",
      description: `Switched to ${newDetailLevel ? 'detailed' : 'summary'} view`,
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

    // Map items to e-sign friendly structure and ensure plain JSON
    const esignItems = quote.items.map((item) => ({
      service: item.name,
      description: item.category,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      total: item.total,
    }));

    const quoteData = JSON.parse(JSON.stringify({
      companyInfo,
      requirements,
      bundleSelection,
      items: esignItems,
    }));

    const { data, error } = await supabase
      .from('quotes')
      .insert({
        quote_number: quoteNumber,
        company_name: companyInfo.name,
        contact_name: companyInfo.contact,
        contact_email: companyInfo.email,
        quote_data: quoteData as any,
        total_amount: quote.total,
        status: 'draft',
        rep_id: profile?.id || null,
      })
      .select('id')
      .single();

    if (error) throw error;

    setSavedQuoteId(data?.id || null);

    toast({
      title: 'Success',
      description: 'Quote saved successfully',
    });
  } catch (error) {
    console.error('Error saving quote:', error);
    toast({
      title: 'Error',
      description: 'Failed to save quote',
      variant: 'destructive',
    });
  }
};

const handleSendForSignature = async () => {
  try {
    let quoteId = savedQuoteId;

    if (!quoteId) {
      await handleSaveQuote();
      quoteId = savedQuoteId; // state may not update immediately
      // Fetch the most recent draft quote for this company as a fallback
      if (!quoteId) {
        const { data: latest, error: latestErr } = await supabase
          .from('quotes')
          .select('id')
          .eq('company_name', companyInfo.name)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (latestErr) throw latestErr;
        quoteId = latest?.id || null;
      }
    }

    if (!quoteId) throw new Error('Unable to determine quote ID');

    const { data, error } = await supabase.functions.invoke('send-quote-for-signature', {
      body: { quoteId },
    });

    if (error) throw error;

    toast({
      title: 'Sent',
      description: 'Quote sent for signature' + (data?.signing_url ? `: ${data.signing_url}` : ''),
    });
  } catch (error) {
    console.error('Error sending quote:', error);
    toast({
      title: 'Error',
      description: 'Failed to send quote for signature',
      variant: 'destructive',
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
            {adminConfig.wizardSettings.showDiscoveryFields && (
              <>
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
              </>
            )}
          </div>
        );

case 3:
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="client-type">Select Client Type</Label>
        <Select
          value={selectedClientTypeId}
          onValueChange={(value) => {
            setSelectedClientTypeId(value);
            // Clear selected package when client type changes
            setBundleSelection((prev) => ({ ...prev, selectedBundle: '' }));
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Choose client type" />
          </SelectTrigger>
          <SelectContent>
            {clientTypes.map((ct) => (
              <SelectItem key={ct.id} value={ct.id}>{ct.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label>Select Package</Label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          {packages
            .filter((p) => !selectedClientTypeId || p.client_type_id === selectedClientTypeId)
            .map((p) => (
              <Card
                key={p.id}
                className={`cursor-pointer transition-colors ${
                  bundleSelection.selectedBundle === p.id
                    ? 'border-primary bg-primary/10'
                    : 'hover:border-primary/50'
                }`}
                onClick={() => setBundleSelection((prev) => ({ ...prev, selectedBundle: p.id }))}
              >
                <CardHeader>
                  <CardTitle className="text-lg">{p.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{p.description || 'Package'}</p>
                </CardContent>
              </Card>
            ))}
        </div>
      </div>

      <div>
        <Label htmlFor="contract-term">Contract Term (months)</Label>
        <Select
          value={bundleSelection.contractTerm.toString()}
          onValueChange={(value) => setBundleSelection((prev) => ({ ...prev, contractTerm: parseInt(value) }))}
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
                <div className="flex items-center justify-between">
                  <CardTitle>Quote Summary</CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleDetailLevel}
                    className="flex items-center gap-2"
                  >
                    {showDetailLevel ? <List className="h-4 w-4" /> : <Grid className="h-4 w-4" />}
                    {showDetailLevel ? 'Summary' : 'Detail'}
                  </Button>
                </div>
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
                  
                  {/* Quote Items Summary */}
                  <div className="border rounded-lg p-4">
                    <h4 className="font-medium mb-3">Services & Products</h4>
                    <div className="space-y-2">
                        {showDetailLevel ? (
                          quote.items.map((item) => (
                            <div key={item.id} className="flex justify-between text-sm">
                              <span>{getDisplayName({ id: item.id, name: item.name, category: item.category, quantity: item.quantity, unitPrice: item.unitPrice, total: item.total }, true)} ({item.quantity}x)</span>
                              <span>{formatCurrency(item.total)}</span>
                            </div>
                          ))
                        ) : (
                          Object.entries(groupItemsByCategory(quote.items.map(item => ({ 
                            ...item, 
                            name: item.name,
                            unitPrice: item.unitPrice,
                            total: item.total 
                          }))))
                            .map(([category, items]) => {
                              const totals = getCategoryTotals(items);
                              return (
                                <div key={category} className="flex justify-between text-sm">
                                  <span>
                                    {category} 
                                    <span className="text-muted-foreground ml-1">({totals.itemCount} items)</span>
                                  </span>
                                  <span>{formatCurrency(totals.totalAmount)}</span>
                                </div>
                              );
                            })
                        )}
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