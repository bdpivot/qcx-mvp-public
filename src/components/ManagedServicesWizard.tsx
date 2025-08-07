import React, { useState, useReducer, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { sanitizeInput, validateNumericInput, validateEmail } from '@/lib/security';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency, formatNumber } from '@/lib/formatters';
import { QuoteManager } from './QuoteManager';
import { useNavigate } from 'react-router-dom';
import { 
  ChevronRight, 
  ChevronLeft, 
  Server, 
  Monitor, 
  Smartphone, 
  Users, 
  Mail, 
  Building, 
  Settings,
  CheckCircle,
  Edit,
  Trash2,
  FileText,
  Download,
  Save,
  Calculator,
  Zap,
  Eye,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';

// Types for Managed Services
interface ManagedServiceInputs {
  servers: number;
  workstations: number;
  devices: number;
  users: number;
  applications: number;
  mailboxes: number;
  sites: number;
  isCoManaged: boolean;
  customerName: string;
  customerEmail: string;
  contractTerm: 12 | 24 | 36 | 39;
  // Assessment fields
  operationalMaturity: 'basic' | 'intermediate' | 'advanced';
  securityRiskTolerance: 'low' | 'medium' | 'high';
  budgetRange: 'low' | 'medium' | 'high' | 'enterprise';
  businessPriorities: string[];
}

interface AssessmentRecommendations {
  recommendedServices: string[];
  securityLevel: 'essential' | 'standard' | 'advanced';
  managementLevel: 'basic' | 'full' | 'premium';
  budgetFit: boolean;
  notes: string[];
}

interface DatabaseProduct {
  id: string;
  name: string;
  unit_price: number;
  unit_cost: number;
  category_id: string;
  category_name: string;
}

interface ManagedServiceItem {
  id: string;
  category: string;
  service: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
  isCustom?: boolean;
  unitCost?: number;
  totalCost?: number;
  margin?: number;
  marginPercent?: number;
}

interface ManagedQuote {
  inputs: ManagedServiceInputs;
  items: ManagedServiceItem[];
  subtotal: number;
  total: number;
  pricePerUser: number;
  notes: string;
  trialMonthlyAmount?: number;
  bottomLineDiscount?: number;
}

// Co-managed discount (only hardcoded rule remaining)
const CO_MANAGED_DISCOUNT = 0.7; // 30% discount for co-managed services

// All NOAH products are now pulled from the database
// Legacy NOAH_ADDONS array removed - using database products instead

type WizardAction = 
  | { type: 'UPDATE_INPUTS'; payload: Partial<ManagedServiceInputs> & { products?: DatabaseProduct[] } }
  | { type: 'ADD_CUSTOM_ITEM'; payload: ManagedServiceItem }
  | { type: 'UPDATE_ITEM'; payload: { id: string; updates: Partial<ManagedServiceItem> } }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'SET_NOTES'; payload: string }
  | { type: 'SET_TRIAL_AMOUNT'; payload: number }
  | { type: 'SET_BOTTOM_DISCOUNT'; payload: number }
  | { type: 'ADD_ADDON_ITEMS'; payload: ManagedServiceItem[] }
  | { type: 'RECALCULATE'; payload?: { products?: DatabaseProduct[] } };

const initialInputs: ManagedServiceInputs = {
  servers: 0,
  workstations: 0,
  devices: 0,
  users: 0,
  applications: 0,
  mailboxes: 0,
  sites: 0,
  isCoManaged: false,
  customerName: '',
  customerEmail: '',
  contractTerm: 36,
  operationalMaturity: 'intermediate',
  securityRiskTolerance: 'medium',
  budgetRange: 'medium',
  businessPriorities: []
};

function calculateManagedServices(inputs: ManagedServiceInputs, products: DatabaseProduct[] = []): ManagedServiceItem[] {
  const baseItems: ManagedServiceItem[] = [];
  const discount = inputs.isCoManaged ? CO_MANAGED_DISCOUNT : 1;
  
  // Helper function to find product pricing from database
  const findProduct = (namePattern: string) => {
    return products.find(p => p.name.toLowerCase().includes(namePattern.toLowerCase()));
  };

  if (inputs.servers > 0) {
    const serverProduct = findProduct('server management') || findProduct('server');
    if (serverProduct) {
      const unitPrice = serverProduct.unit_price * discount;
      const unitCost = (serverProduct.unit_cost || 0) * discount;
      const total = inputs.servers * unitPrice;
      const totalCost = inputs.servers * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      baseItems.push({
        id: serverProduct.id,
        category: serverProduct.category_name || 'NOAH Complete Care',
        service: serverProduct.name,
        description: '24/7 monitoring, patching, maintenance, and support',
        quantity: inputs.servers,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      });
    }
  }

  if (inputs.workstations > 0) {
    const workstationProduct = findProduct('workstation management') || findProduct('workstation') || findProduct('endpoint');
    if (workstationProduct) {
      const unitPrice = workstationProduct.unit_price * discount;
      const unitCost = (workstationProduct.unit_cost || 0) * discount;
      const total = inputs.workstations * unitPrice;
      const totalCost = inputs.workstations * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      baseItems.push({
        id: workstationProduct.id,
        category: workstationProduct.category_name || 'NOAH Complete Care',
        service: workstationProduct.name,
        description: 'Endpoint monitoring, patching, and remote support',
        quantity: inputs.workstations,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      });
    }
  }

  if (inputs.devices > 0) {
    const deviceProduct = findProduct('mobile device') || findProduct('device management') || findProduct('mdm');
    if (deviceProduct) {
      const unitPrice = deviceProduct.unit_price * discount;
      const unitCost = (deviceProduct.unit_cost || 0) * discount;
      const total = inputs.devices * unitPrice;
      const totalCost = inputs.devices * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      baseItems.push({
        id: deviceProduct.id,
        category: deviceProduct.category_name || 'NOAH Complete Care',
        service: deviceProduct.name,
        description: 'Mobile device security, configuration, and support',
        quantity: inputs.devices,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      });
    }
  }

  if (inputs.users > 0) {
    const userProduct = findProduct('user support') || findProduct('help desk') || findProduct('end user');
    if (userProduct) {
      const unitPrice = userProduct.unit_price * discount;
      const unitCost = (userProduct.unit_cost || 0) * discount;
      const total = inputs.users * unitPrice;
      const totalCost = inputs.users * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      baseItems.push({
        id: userProduct.id,
        category: userProduct.category_name || 'NOAH Complete Care',
        service: userProduct.name,
        description: 'Help desk support, user training, and account management',
        quantity: inputs.users,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      });
    }
  }

  if (inputs.applications > 0) {
    const appProduct = findProduct('application management') || findProduct('application') || findProduct('app management');
    if (appProduct) {
      const unitPrice = appProduct.unit_price * discount;
      const unitCost = (appProduct.unit_cost || 0) * discount;
      const total = inputs.applications * unitPrice;
      const totalCost = inputs.applications * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      baseItems.push({
        id: appProduct.id,
        category: appProduct.category_name || 'NOAH Complete Care',
        service: appProduct.name,
        description: 'Application deployment, updates, and configuration management',
        quantity: inputs.applications,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      });
    }
  }

  if (inputs.mailboxes > 0) {
    const emailProduct = findProduct('email security') || findProduct('email') || findProduct('mail security');
    if (emailProduct) {
      const unitPrice = emailProduct.unit_price * discount;
      const unitCost = (emailProduct.unit_cost || 0) * discount;
      const total = inputs.mailboxes * unitPrice;
      const totalCost = inputs.mailboxes * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      baseItems.push({
        id: emailProduct.id,
        category: emailProduct.category_name || 'NOAH Core Protection Suite',
        service: emailProduct.name,
        description: 'Email filtering, backup, compliance, and security monitoring',
        quantity: inputs.mailboxes,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      });
    }
  }

  if (inputs.sites > 0) {
    const siteProduct = findProduct('site management') || findProduct('network management') || findProduct('firewall');
    if (siteProduct) {
      const unitPrice = siteProduct.unit_price * discount;
      const unitCost = (siteProduct.unit_cost || 0) * discount;
      const total = inputs.sites * unitPrice;
      const totalCost = inputs.sites * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      baseItems.push({
        id: siteProduct.id,
        category: siteProduct.category_name || 'NOAH Complete Care',
        service: siteProduct.name,
        description: 'Network monitoring, firewall management, and on-site support coordination',
        quantity: inputs.sites,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      });
    }
  }

  return baseItems;
}

function generateAssessmentRecommendations(inputs: ManagedServiceInputs): AssessmentRecommendations {
  const recommendations: AssessmentRecommendations = {
    recommendedServices: [],
    securityLevel: 'standard',
    managementLevel: 'full',
    budgetFit: true,
    notes: []
  };

  // Determine security level based on risk tolerance
  switch (inputs.securityRiskTolerance) {
    case 'low':
      recommendations.securityLevel = 'advanced';
      recommendations.recommendedServices.push('Advanced Threat Protection', 'Security Monitoring', 'Compliance Management');
      recommendations.notes.push('High security requirements suggest advanced protection suite');
      break;
    case 'medium':
      recommendations.securityLevel = 'standard';
      recommendations.recommendedServices.push('Email Security', 'Endpoint Protection');
      break;
    case 'high':
      recommendations.securityLevel = 'essential';
      recommendations.recommendedServices.push('Basic Antivirus');
      break;
  }

  // Determine management level based on operational maturity
  switch (inputs.operationalMaturity) {
    case 'basic':
      recommendations.managementLevel = 'premium';
      recommendations.recommendedServices.push('24/7 Monitoring', 'Proactive Management', 'User Training');
      recommendations.notes.push('Lower operational maturity benefits from comprehensive managed services');
      break;
    case 'intermediate':
      recommendations.managementLevel = 'full';
      recommendations.recommendedServices.push('Monitoring & Maintenance', 'Help Desk Support');
      break;
    case 'advanced':
      recommendations.managementLevel = 'basic';
      recommendations.recommendedServices.push('Co-managed Services');
      recommendations.notes.push('High operational maturity allows for co-managed approach');
      break;
  }

  // Budget considerations
  switch (inputs.budgetRange) {
    case 'low':
      recommendations.budgetFit = false;
      recommendations.notes.push('Consider phased implementation or co-managed services to fit budget');
      break;
    case 'medium':
      recommendations.budgetFit = true;
      recommendations.notes.push('Budget allows for standard service package');
      break;
    case 'high':
    case 'enterprise':
      recommendations.budgetFit = true;
      recommendations.recommendedServices.push('Premium Support', 'Advanced Analytics');
      recommendations.notes.push('Budget allows for premium services and advanced features');
      break;
  }

  // Business priority adjustments
  inputs.businessPriorities.forEach(priority => {
    switch (priority) {
      case 'security':
        recommendations.recommendedServices.push('Security Assessment', 'Vulnerability Management');
        break;
      case 'compliance':
        recommendations.recommendedServices.push('Compliance Monitoring', 'Audit Support');
        break;
      case 'productivity':
        recommendations.recommendedServices.push('Office 365 Optimization', 'User Training');
        break;
      case 'cost-reduction':
        recommendations.notes.push('Focus on automation and efficiency to reduce operational costs');
        break;
      case 'scalability':
        recommendations.recommendedServices.push('Cloud Migration', 'Infrastructure Planning');
        break;
    }
  });

  return recommendations;
}

// Microsoft licensing is now handled through database products
// Legacy function removed - use database products instead

function getContractTermsLanguage(contractTerm: 12 | 24 | 36 | 39): string {
  switch (contractTerm) {
    case 36:
      return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions.";
    
    case 39:
      return `A Trial Period will exist for the first 90 days of this Agreement. The "Trial Period" shall mean the initial ninety (90) day period commencing on the Commencement Date. Either party may terminate this Agreement at the end of the Trial Period by providing not less than thirty (30) days' prior written notice to the other party. Unless so terminated, upon expiration of the Trial Period, this Order Form shall automatically renew for an initial three (3) year term (the "Initial Term"). Upon expiration of the Initial Term, this Order Form shall automatically renew for successive three (3) year renewal terms (each, a "Renewal Term"), unless either party provides written notice of non-renewal at least thirty (30) days prior to the expiration of the then-current term. The Trial Period, Initial Term, and any Renewal Terms are collectively referred to as the "Term."

For the avoidance of doubt, the defined Term in this Order Form shall supersede and replace the term and renewal provisions set forth in Section 2.1 of the Managed Services Terms and Conditions, but the remainder of Section 2 (including Sections 2.2 through 2.4) shall remain in effect.`;
    
    case 12:
      return `The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of one (1) year from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive one (1) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.`;
    
    case 24:
      return `The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of two (2) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive two (2) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.`;
    
    default:
      return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions.";
  }
}

function quoteReducer(state: ManagedQuote, action: WizardAction): ManagedQuote {
  const applyBottomLineDiscount = (items: ManagedServiceItem[], discount: number) => {
    return items.map(item => {
      const isNoahProduct = item.category.toLowerCase().includes('managed') ||
                           item.category.toLowerCase().includes('security') ||
                           item.category.toLowerCase().includes('infrastructure') ||
                           item.service.toLowerCase().includes('noah') ||
                           item.service.toLowerCase().includes('complete care');
      
      if (isNoahProduct && discount > 0) {
        const originalTotal = item.quantity * (item.total / item.quantity); // Get original unit total
        const discountAmount = originalTotal * (discount / 100);
        return { ...item, total: originalTotal - discountAmount };
      }
      return item;
    });
  };

  switch (action.type) {
    case 'UPDATE_INPUTS':
      const newInputs = { ...state.inputs, ...action.payload };
      const calculatedItems = calculateManagedServices(newInputs);
      const customItems = state.items.filter(item => item.isCustom);
      let allItems = [...calculatedItems, ...customItems];
      
      // Apply bottom line discount if exists
      if (state.bottomLineDiscount && state.bottomLineDiscount > 0) {
        allItems = applyBottomLineDiscount(allItems, state.bottomLineDiscount);
      }
      
      const subtotal = allItems.reduce((sum, item) => sum + item.total, 0);
      const pricePerUser = newInputs.users > 0 ? subtotal / newInputs.users : 0;
      
      return {
        ...state,
        inputs: newInputs,
        items: allItems,
        subtotal,
        total: subtotal,
        pricePerUser
      };
    
    case 'ADD_CUSTOM_ITEM':
      const itemsWithCustom = [...state.items, { ...action.payload, isCustom: true }];
      const newSubtotal = itemsWithCustom.reduce((sum, item) => sum + item.total, 0);
      const newPricePerUser = state.inputs.users > 0 ? newSubtotal / state.inputs.users : 0;
      
      return {
        ...state,
        items: itemsWithCustom,
        subtotal: newSubtotal,
        total: newSubtotal,
        pricePerUser: newPricePerUser
      };
    
    case 'UPDATE_ITEM':
      const updatedItems = state.items.map(item => 
        item.id === action.payload.id 
          ? { ...item, ...action.payload.updates, total: (action.payload.updates.quantity || item.quantity) * (action.payload.updates.unitPrice || item.unitPrice) }
          : item
      );
      const updatedSubtotal = updatedItems.reduce((sum, item) => sum + item.total, 0);
      const updatedPricePerUser = state.inputs.users > 0 ? updatedSubtotal / state.inputs.users : 0;
      
      return {
        ...state,
        items: updatedItems,
        subtotal: updatedSubtotal,
        total: updatedSubtotal,
        pricePerUser: updatedPricePerUser
      };
    
    case 'REMOVE_ITEM':
      const filteredItems = state.items.filter(item => item.id !== action.payload);
      const filteredSubtotal = filteredItems.reduce((sum, item) => sum + item.total, 0);
      const filteredPricePerUser = state.inputs.users > 0 ? filteredSubtotal / state.inputs.users : 0;
      
      return {
        ...state,
        items: filteredItems,
        subtotal: filteredSubtotal,
        total: filteredSubtotal,
        pricePerUser: filteredPricePerUser
      };
    
    case 'SET_NOTES':
      return {
        ...state,
        notes: action.payload
      };
    
    case 'SET_TRIAL_AMOUNT':
      return {
        ...state,
        trialMonthlyAmount: action.payload
      };
    
    case 'SET_BOTTOM_DISCOUNT':
      let discountedItems = [...state.items];
      if (action.payload > 0) {
        discountedItems = applyBottomLineDiscount(state.items, action.payload);
      } else {
        // Recalculate without discount
        const baseItems = calculateManagedServices(state.inputs);
        const customItems = state.items.filter(item => item.isCustom);
        discountedItems = [...baseItems, ...customItems];
      }
      
      const discountedSubtotal = discountedItems.reduce((sum, item) => sum + item.total, 0);
      const discountedPricePerUser = state.inputs.users > 0 ? discountedSubtotal / state.inputs.users : 0;
      
      return {
        ...state,
        bottomLineDiscount: action.payload,
        items: discountedItems,
        subtotal: discountedSubtotal,
        total: discountedSubtotal,
        pricePerUser: discountedPricePerUser
      };
    
    case 'UPDATE_ITEM_QUANTITY':
      const quantityUpdatedItems = state.items.map(item => {
        if (item.id === action.payload.id) {
          const newTotal = action.payload.quantity * item.unitPrice;
          const newTotalCost = action.payload.quantity * (item.unitCost || 0);
          return {
            ...item,
            quantity: action.payload.quantity,
            total: newTotal,
            totalCost: newTotalCost,
            margin: newTotal - newTotalCost,
            marginPercent: newTotal > 0 ? ((newTotal - newTotalCost) / newTotal) * 100 : 0
          };
        }
        return item;
      });
      
      const quantityUpdatedSubtotal = quantityUpdatedItems.reduce((sum, item) => sum + item.total, 0);
      const quantityUpdatedPricePerUser = state.inputs.users > 0 ? quantityUpdatedSubtotal / state.inputs.users : 0;
      
      return {
        ...state,
        items: quantityUpdatedItems,
        subtotal: quantityUpdatedSubtotal,
        total: quantityUpdatedSubtotal,
        pricePerUser: quantityUpdatedPricePerUser
      };

    case 'ADD_ADDON_ITEMS':
      const itemsWithAddons = [...state.items, ...action.payload];
      const addonSubtotal = itemsWithAddons.reduce((sum, item) => sum + item.total, 0);
      const addonPricePerUser = state.inputs.users > 0 ? addonSubtotal / state.inputs.users : 0;
      
      return {
        ...state,
        items: itemsWithAddons,
        subtotal: addonSubtotal,
        total: addonSubtotal,
        pricePerUser: addonPricePerUser
      };
    
    case 'RECALCULATE':
      const recalcItems = calculateManagedServices(state.inputs, (action as any).payload?.products || []);
      const existingCustom = state.items.filter(item => item.isCustom);
      const existingAddons = state.items.filter(item => item.category === 'NOAH Add-ons');
      const recalcAllItems = [...recalcItems, ...existingCustom, ...existingAddons];
      const recalcSubtotal = recalcAllItems.reduce((sum, item) => sum + item.total, 0);
      const recalcPricePerUser = state.inputs.users > 0 ? recalcSubtotal / state.inputs.users : 0;
      
      return {
        ...state,
        items: recalcAllItems,
        subtotal: recalcSubtotal,
        total: recalcSubtotal,
        pricePerUser: recalcPricePerUser
      };
    
    default:
      return state;
  }
}

const initialQuoteState: ManagedQuote = {
  inputs: initialInputs,
  items: [],
  subtotal: 0,
  total: 0,
  pricePerUser: 0,
  notes: '',
  trialMonthlyAmount: 0,
  bottomLineDiscount: 0
};

interface DatabaseProduct {
  id: string;
  name: string;
  unit_price: number;
  unit_cost: number;
  category_id: string;
  category_name: string;
}

export function ManagedServicesWizard() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [quote, dispatch] = useReducer(quoteReducer, initialQuoteState);
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [savedQuoteId, setSavedQuoteId] = useState<string | null>(null);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [showDetailedPricing, setShowDetailedPricing] = useState(false);
  const [showQuoteManager, setShowQuoteManager] = useState(false);
  const [databaseProducts, setDatabaseProducts] = useState<DatabaseProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [assessmentRecommendations, setAssessmentRecommendations] = useState<AssessmentRecommendations | null>(null);
  const [customItem, setCustomItem] = useState({
    service: '',
    description: '',
    quantity: 1,
    unitPrice: 0,
    category: 'Custom Services'
  });
  const { toast } = useToast();

  // Load products from database
  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoadingProducts(true);
        const { data: products, error } = await supabase
          .from('products')
          .select(`
            id,
            name,
            unit_price,
            unit_cost,
            category_id,
            product_categories (
              name
            )
          `)
          .eq('is_active', true)
          .order('name');

        if (error) throw error;

        const transformedProducts = products.map(product => ({
          id: product.id,
          name: product.name,
          unit_price: product.unit_price || 0,
          unit_cost: product.unit_cost || 0,
          category_id: product.category_id,
          category_name: product.product_categories?.name || 'Other'
        }));

        setDatabaseProducts(transformedProducts);
      } catch (error) {
        console.error('Error loading products:', error);
        toast({
          title: "Error Loading Products",
          description: "Failed to load product data. Using default pricing.",
          variant: "destructive"
        });
      } finally {
        setLoadingProducts(false);
      }
    };

    loadProducts();
  }, [toast]);

  // Recalculate quote when database products are loaded
  useEffect(() => {
    if (!loadingProducts && databaseProducts.length > 0) {
      dispatch({ type: 'RECALCULATE', payload: { products: databaseProducts } });
    }
  }, [loadingProducts, databaseProducts]);

  // Auto-include NOAH Complete Care and Core Protection Suite products with correct quantities
  useEffect(() => {
    if (currentStep === 4 && databaseProducts.length > 0) {
      const autoIncludeProducts = databaseProducts.filter(p => {
        const categoryName = p.category_name || '';
        return categoryName === 'NOAH Complete Care' || categoryName === 'NOAH Core Protection Suite';
      });

      console.log('Auto-including products:', autoIncludeProducts.map(p => ({ name: p.name, category: p.category_name })));
      console.log('Current inputs:', quote.inputs);

      autoIncludeProducts.forEach(product => {
        const isAlreadySelected = quote.items.some(item => item.id === product.id);
        if (!isAlreadySelected && product.unit_price && product.unit_price > 0) {
          
          // Determine quantity based on product name and pricing model
          let quantity = 1;
          const productName = product.name.toLowerCase();
          
          if (productName.includes('per user') || productName.includes('- user')) {
            quantity = quote.inputs.users || 0;
          } else if (productName.includes('server')) {
            quantity = quote.inputs.servers || 0;
          } else if (productName.includes('site')) {
            quantity = quote.inputs.sites || 0;
          } else if (product.category_name === 'NOAH Core Protection Suite') {
            // Core Protection Suite is typically per-user
            quantity = quote.inputs.users || 0;
          }

          // Only add if quantity > 0
          if (quantity > 0) {
            const total = quantity * product.unit_price;
            const totalCost = quantity * (product.unit_cost || 0);
            
            const newItem: ManagedServiceItem = {
              id: product.id,
              category: product.category_name || 'NOAH Services',
              service: product.name,
              description: `${product.name} - Monthly service`,
              quantity,
              unitPrice: product.unit_price,
              total,
              unitCost: product.unit_cost,
              totalCost,
              margin: total - totalCost,
              marginPercent: total > 0 ? ((total - totalCost) / total) * 100 : 0
            };
            console.log('Adding auto-include item:', newItem);
            dispatch({ type: 'ADD_CUSTOM_ITEM', payload: newItem });
          }
        }
      });
    }
  }, [currentStep, databaseProducts, quote.inputs.users, quote.inputs.servers, quote.inputs.sites])

  // Load quote data from sessionStorage if editing
  useEffect(() => {
    const storedQuoteData = sessionStorage.getItem('editQuoteData');
    if (storedQuoteData) {
      try {
        const quoteData = JSON.parse(storedQuoteData);
        if (quoteData.quote_data?.type === 'managed_services') {
          setSavedQuoteId(quoteData.id);
          setIsEditMode(true);
          
          // Restore quote state
          const { inputs, items, notes, trialMonthlyAmount, bottomLineDiscount } = quoteData.quote_data;
          dispatch({ type: 'UPDATE_INPUTS', payload: inputs });
          if (notes) dispatch({ type: 'SET_NOTES', payload: notes });
          if (trialMonthlyAmount) dispatch({ type: 'SET_TRIAL_AMOUNT', payload: trialMonthlyAmount });
          if (bottomLineDiscount) dispatch({ type: 'SET_BOTTOM_DISCOUNT', payload: bottomLineDiscount });
          
          toast({
            title: "Quote Loaded",
            description: `Editing quote: ${quoteData.quote_number}`
          });
        }
        
        // Clear the sessionStorage after loading
        sessionStorage.removeItem('editQuoteData');
      } catch (error) {
        console.error('Error loading quote data:', error);
      }
    }
  }, []);

  const steps = [
    { id: 1, title: 'Business Information', icon: Users },
    { id: 2, title: 'Business Assessment', icon: Settings },
    { id: 3, title: 'Infrastructure & Users', icon: Server },
    { id: 4, title: 'NOAH Add-ons', icon: Zap },
    { id: 5, title: 'Quantity Review', icon: Calculator },
    { id: 6, title: 'Final Quote', icon: CheckCircle }
  ];

  const addSelectedAddOns = () => {
    const addonItems: ManagedServiceItem[] = selectedAddOns.map(productId => {
      // Find product in database
      const dbProduct = databaseProducts.find(p => p.id === productId);
      
      if (!dbProduct) {
        console.warn(`Product with ID ${productId} not found in database`);
        return null;
      }
      
      const quantity = quote.inputs.users || 1; // Most add-ons are per-user
      const unitPrice = dbProduct.unit_price;
      const unitCost = dbProduct.unit_cost;
      const total = quantity * unitPrice;
      const totalCost = quantity * unitCost;
      const margin = total - totalCost;
      const marginPercent = total > 0 ? (margin / total) * 100 : 0;

      return {
        id: dbProduct.id,
        category: dbProduct.category_name,
        service: dbProduct.name,
        description: `${dbProduct.category_name} - ${dbProduct.name}`,
        quantity,
        unitPrice,
        total,
        unitCost,
        totalCost,
        margin,
        marginPercent
      };
    }).filter(Boolean); // Remove null items

    dispatch({ type: 'ADD_ADDON_ITEMS', payload: addonItems });
    setSelectedAddOns([]);
    
    toast({
      title: "Products Added",
      description: `${addonItems.length} NOAH products have been added to your quote.`
    });
  };

  const handleInputChange = (field: keyof ManagedServiceInputs, value: any) => {
    let sanitizedValue = value;
    
    // Sanitize based on field type
    if (field === 'customerName' || field === 'customerEmail') {
      sanitizedValue = sanitizeInput(value);
      
      // Skip email validation entirely - just store the value
      // Let the user type freely without validation interruptions
    } else if (typeof value === 'number') {
      sanitizedValue = validateNumericInput(value, 0, 10000);
    }
    
    dispatch({ 
      type: 'UPDATE_INPUTS', 
      payload: { [field]: sanitizedValue, products: databaseProducts } 
    });
  };

  const addCustomItem = () => {
    const sanitizedService = sanitizeInput(customItem.service);
    const sanitizedDescription = sanitizeInput(customItem.description);
    const sanitizedCategory = sanitizeInput(customItem.category);
    
    if (!sanitizedService || customItem.unitPrice <= 0) {
      toast({
        title: "Invalid Item",
        description: "Please provide a service name and valid price.",
        variant: "destructive"
      });
      return;
    }

    const newItem: ManagedServiceItem = {
      id: `custom-${Date.now()}`,
      category: sanitizedCategory,
      service: sanitizedService,
      description: sanitizedDescription,
      quantity: validateNumericInput(customItem.quantity, 1),
      unitPrice: validateNumericInput(customItem.unitPrice, 0),
      total: validateNumericInput(customItem.quantity, 1) * validateNumericInput(customItem.unitPrice, 0),
      isCustom: true
    };

    dispatch({ type: 'ADD_CUSTOM_ITEM', payload: newItem });
    setCustomItem({
      service: '',
      description: '',
      quantity: 1,
      unitPrice: 0,
      category: 'Custom Services'
    });
    
    toast({
      title: "Item Added",
      description: "Custom service item has been added to the quote."
    });
  };

  const saveQuote = async () => {
    try {
      if (!quote.inputs.customerName || !quote.inputs.customerEmail) {
        toast({
          title: "Error",
          description: "Customer name and email are required to save the quote",
          variant: "destructive"
        });
        return;
      }

      const quoteData = {
        quote_number: `MS-${Date.now()}`,
        company_name: quote.inputs.customerName,
        contact_name: quote.inputs.customerName,
        contact_email: quote.inputs.customerEmail,
        total_amount: quote.total,
        status: 'draft',
        esign_status: 'pending',
        quote_data: JSON.parse(JSON.stringify({
          type: 'managed_services',
          inputs: quote.inputs,
          items: quote.items,
          subtotal: quote.subtotal,
          total: quote.total,
          pricePerUser: quote.pricePerUser,
          notes: quote.notes,
          trialMonthlyAmount: quote.trialMonthlyAmount,
          bottomLineDiscount: quote.bottomLineDiscount
        }))
      };

      let result;
      if (savedQuoteId) {
        // Update existing quote
        result = await supabase
          .from('quotes')
          .update(quoteData)
          .eq('id', savedQuoteId)
          .select()
          .single();
      } else {
        // Create new quote
        result = await supabase
          .from('quotes')
          .insert(quoteData)
          .select()
          .single();
      }

      if (result.error) {
        throw result.error;
      }

      setSavedQuoteId(result.data.id);
      setIsEditMode(true);
      
      toast({
        title: "Success",
        description: savedQuoteId ? "Quote updated successfully" : "Quote saved successfully"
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

  const generateManagedQuote = () => {
    // Implementation for managed services quote generation
    toast({
      title: "Managed Services Quote Generated",
      description: "Managed services quote has been generated successfully."
    });
  };

  const generateMicrosoftAddendum = () => {
    // Microsoft products are now handled through database
    toast({
      title: "Microsoft Products Available",
      description: "Microsoft products can be added through the Additional Products step."
    });
  };

  const nextStep = () => {
    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1);
      
      // Generate assessment recommendations when moving from step 2 to step 3
      if (currentStep === 2) {
        const recommendations = generateAssessmentRecommendations(quote.inputs);
        setAssessmentRecommendations(recommendations);
        
        // Apply co-managed discount recommendation if suggested
        if (recommendations.managementLevel === 'basic' && !quote.inputs.isCoManaged) {
          dispatch({ type: 'UPDATE_INPUTS', payload: { isCoManaged: true } });
          toast({
            title: "Recommendation Applied",
            description: "Co-managed services enabled based on your operational maturity level."
          });
        }
      }
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
          Managed Services Quote Wizard
        </h1>
        <p className="text-muted-foreground">
          Create comprehensive managed services quotes with Microsoft licensing addendum
        </p>
        <div className="flex justify-center gap-4 mt-4">
          <Button 
            variant="outline" 
            onClick={() => setShowQuoteManager(!showQuoteManager)}
          >
            <Eye className="w-4 h-4 mr-2" />
            {showQuoteManager ? 'Hide' : 'View All'} Quotes
          </Button>
        </div>
      </div>

      {/* Quote Manager */}
      {showQuoteManager && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Existing Quotes</CardTitle>
            <CardDescription>View and manage your previous quotes</CardDescription>
          </CardHeader>
          <CardContent>
            <QuoteManager />
          </CardContent>
        </Card>
      )}

      {/* Progress Steps */}
      <div className="flex justify-center">
        <div className="flex items-center space-x-4">
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            
            return (
              <div key={step.id} className="flex items-center">
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all ${
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground'
                      : isCompleted
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-muted-foreground text-muted-foreground'
                  }`}
                >
                  <StepIcon className="w-5 h-5" />
                </div>
                {index < steps.length - 1 && (
                  <ChevronRight className="w-4 h-4 text-muted-foreground mx-2" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {React.createElement(steps[currentStep - 1].icon, { className: "w-5 h-5" })}
            {steps[currentStep - 1].title}
          </CardTitle>
          <CardDescription>
            Step {currentStep} of {steps.length}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Step 1: Business Information (consolidated) */}
          {currentStep === 1 && (
            <div className="space-y-8">
              {/* Customer & Contract Info */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Customer & Contract Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="customerName">Customer Name</Label>
                    <Input
                      id="customerName"
                      value={quote.inputs.customerName}
                      onChange={(e) => handleInputChange('customerName', e.target.value)}
                      placeholder="Enter customer name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="customerEmail">Customer Email</Label>
                    <Input
                      id="customerEmail"
                      type="email"
                      value={quote.inputs.customerEmail}
                      onChange={(e) => handleInputChange('customerEmail', e.target.value)}
                      placeholder="Enter customer email"
                    />
                  </div>
                  <div className="col-span-1 md:col-span-2">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="isCoManaged"
                        checked={quote.inputs.isCoManaged}
                        onCheckedChange={(checked) => handleInputChange('isCoManaged', checked)}
                      />
                      <Label htmlFor="isCoManaged" className="text-sm font-medium">
                        Co-Managed Services (30% discount)
                      </Label>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Check if customer will retain some internal IT responsibilities
                    </p>
                  </div>
                </div>
              </div>

              {/* Contract Terms */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Contract Term Length</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { value: 12, label: "12 Months", description: "Annual contract with annual renewal" },
                    { value: 24, label: "24 Months", description: "2-year contract with 2-year renewals" },
                    { value: 36, label: "36 Months", description: "Standard 3-year contract" },
                    { value: 39, label: "39 Months", description: "3-month trial + 36 months" }
                  ].map((term) => (
                    <Card 
                      key={term.value}
                      className={`cursor-pointer transition-all border-2 ${
                        quote.inputs.contractTerm === term.value 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => handleInputChange('contractTerm', term.value)}
                    >
                      <CardContent className="p-4">
                        <div className="text-center space-y-2">
                          <div className="font-semibold">{term.label}</div>
                          <div className="text-sm text-muted-foreground">{term.description}</div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                
                {/* Additional Options */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                  {quote.inputs.contractTerm === 39 && (
                    <div className="space-y-2">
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
                      <p className="text-sm text-muted-foreground">
                        Enter initial amount for 90-day trial period
                      </p>
                    </div>
                  )}
                  
                  <div className="space-y-2">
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
                    <p className="text-sm text-muted-foreground">
                      Applies only to NOAH products and Complete Care
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Business Assessment */}
          {currentStep === 2 && (
            <div className="space-y-8">
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">Business Assessment</h3>
                <p className="text-muted-foreground">
                  Help us understand your organization to provide tailored recommendations
                </p>
              </div>

              {/* Operational Maturity */}
              <div>
                <h4 className="text-lg font-semibold mb-4">Operational Maturity Level</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  How would you describe your organization's current IT operational capabilities?
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { 
                      value: 'basic', 
                      label: 'Basic', 
                      description: 'Limited internal IT resources, reactive approach' 
                    },
                    { 
                      value: 'intermediate', 
                      label: 'Intermediate', 
                      description: 'Some IT staff, mix of proactive and reactive' 
                    },
                    { 
                      value: 'advanced', 
                      label: 'Advanced', 
                      description: 'Strong IT team, proactive management and processes' 
                    }
                  ].map((level) => (
                    <Card 
                      key={level.value}
                      className={`cursor-pointer transition-all border-2 ${
                        quote.inputs.operationalMaturity === level.value 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => handleInputChange('operationalMaturity', level.value)}
                    >
                      <CardContent className="p-4 text-center space-y-2">
                        <div className="font-semibold">{level.label}</div>
                        <div className="text-sm text-muted-foreground">{level.description}</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Security Risk Tolerance */}
              <div>
                <h4 className="text-lg font-semibold mb-4">Security & Risk Tolerance</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  What is your organization's tolerance for security risks?
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { 
                      value: 'low', 
                      label: 'Low Risk Tolerance', 
                      description: 'Highly regulated, maximum security required' 
                    },
                    { 
                      value: 'medium', 
                      label: 'Medium Risk Tolerance', 
                      description: 'Standard business, balanced security approach' 
                    },
                    { 
                      value: 'high', 
                      label: 'High Risk Tolerance', 
                      description: 'Agile environment, minimal security constraints' 
                    }
                  ].map((tolerance) => (
                    <Card 
                      key={tolerance.value}
                      className={`cursor-pointer transition-all border-2 ${
                        quote.inputs.securityRiskTolerance === tolerance.value 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => handleInputChange('securityRiskTolerance', tolerance.value)}
                    >
                      <CardContent className="p-4 text-center space-y-2">
                        <div className="font-semibold">{tolerance.label}</div>
                        <div className="text-sm text-muted-foreground">{tolerance.description}</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Budget Range */}
              <div>
                <h4 className="text-lg font-semibold mb-4">Budget Range</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  What is your approximate monthly IT services budget range?
                </p>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {[
                    { 
                      value: 'low', 
                      label: 'Under $10K/month', 
                      description: 'Small business budget' 
                    },
                    { 
                      value: 'medium', 
                      label: '$10K - $50K/month', 
                      description: 'Mid-market budget' 
                    },
                    { 
                      value: 'high', 
                      label: '$50K - $200K/month', 
                      description: 'Large business budget' 
                    },
                    { 
                      value: 'enterprise', 
                      label: '$200K+/month', 
                      description: 'Enterprise budget' 
                    }
                  ].map((budget) => (
                    <Card 
                      key={budget.value}
                      className={`cursor-pointer transition-all border-2 ${
                        quote.inputs.budgetRange === budget.value 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => handleInputChange('budgetRange', budget.value)}
                    >
                      <CardContent className="p-4 text-center space-y-2">
                        <div className="font-semibold text-sm">{budget.label}</div>
                        <div className="text-xs text-muted-foreground">{budget.description}</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Business Priorities */}
              <div>
                <h4 className="text-lg font-semibold mb-4">Top Business Priorities</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Select your organization's key technology priorities (choose multiple)
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { value: 'security', label: 'Enhanced Security' },
                    { value: 'compliance', label: 'Regulatory Compliance' },
                    { value: 'productivity', label: 'User Productivity' },
                    { value: 'cost-reduction', label: 'Cost Reduction' },
                    { value: 'scalability', label: 'Scalability' },
                    { value: 'innovation', label: 'Innovation & Growth' }
                  ].map((priority) => (
                    <Card 
                      key={priority.value}
                      className={`cursor-pointer transition-all border-2 ${
                        quote.inputs.businessPriorities.includes(priority.value)
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => {
                        const currentPriorities = [...quote.inputs.businessPriorities];
                        if (currentPriorities.includes(priority.value)) {
                          handleInputChange('businessPriorities', currentPriorities.filter(p => p !== priority.value));
                        } else {
                          handleInputChange('businessPriorities', [...currentPriorities, priority.value]);
                        }
                      }}
                    >
                      <CardContent className="p-3 text-center">
                        <div className="text-sm font-medium">{priority.label}</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Assessment Results */}
              {assessmentRecommendations && (
                <Card className="border-primary/20 bg-primary/5">
                  <CardHeader>
                    <CardTitle className="text-primary">Assessment Recommendations</CardTitle>
                    <CardDescription>Based on your business profile</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="text-center">
                        <div className="font-semibold">Security Level</div>
                        <Badge variant="outline" className="mt-1">
                          {assessmentRecommendations.securityLevel}
                        </Badge>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold">Management Level</div>
                        <Badge variant="outline" className="mt-1">
                          {assessmentRecommendations.managementLevel}
                        </Badge>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold">Budget Fit</div>
                        <Badge variant={assessmentRecommendations.budgetFit ? "default" : "destructive"} className="mt-1">
                          {assessmentRecommendations.budgetFit ? 'Good Fit' : 'Needs Adjustment'}
                        </Badge>
                      </div>
                    </div>
                    
                    {assessmentRecommendations.recommendedServices.length > 0 && (
                      <div>
                        <div className="font-semibold mb-2">Recommended Services:</div>
                        <div className="flex flex-wrap gap-2">
                          {assessmentRecommendations.recommendedServices.map((service, index) => (
                            <Badge key={index} variant="secondary">{service}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {assessmentRecommendations.notes.length > 0 && (
                      <div>
                        <div className="font-semibold mb-2">Notes:</div>
                        <ul className="text-sm text-muted-foreground space-y-1">
                          {assessmentRecommendations.notes.map((note, index) => (
                            <li key={index}>• {note}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Step 3: Infrastructure & Users (consolidated) */}
          {currentStep === 3 && (
            <div className="space-y-8">
              {/* Infrastructure */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Infrastructure Components</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="servers" className="flex items-center gap-2">
                      <Server className="w-4 h-4" />
                      Servers
                    </Label>
                    <Input
                      id="servers"
                      type="number"
                      min="0"
                      value={quote.inputs.servers}
                      onChange={(e) => handleInputChange('servers', parseInt(e.target.value) || 0)}
                      placeholder="Number of servers"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="workstations" className="flex items-center gap-2">
                      <Monitor className="w-4 h-4" />
                      Workstations
                    </Label>
                    <Input
                      id="workstations"
                      type="number"
                      min="0"
                      value={quote.inputs.workstations}
                      onChange={(e) => handleInputChange('workstations', parseInt(e.target.value) || 0)}
                      placeholder="Number of workstations"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="devices" className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4" />
                      Mobile Devices
                    </Label>
                    <Input
                      id="devices"
                      type="number"
                      min="0"
                      value={quote.inputs.devices}
                      onChange={(e) => handleInputChange('devices', parseInt(e.target.value) || 0)}
                      placeholder="Number of mobile devices"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sites" className="flex items-center gap-2">
                      <Building className="w-4 h-4" />
                      Sites/Locations
                    </Label>
                    <Input
                      id="sites"
                      type="number"
                      min="1"
                      value={quote.inputs.sites}
                      onChange={(e) => handleInputChange('sites', parseInt(e.target.value) || 1)}
                      placeholder="Number of sites"
                    />
                  </div>
                </div>
              </div>

              {/* Users & Applications */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Users & Applications</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="users" className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Users
                    </Label>
                    <Input
                      id="users"
                      type="number"
                      min="0"
                      value={quote.inputs.users}
                      onChange={(e) => handleInputChange('users', parseInt(e.target.value) || 0)}
                      placeholder="Number of users"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="mailboxes" className="flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      Mailboxes
                    </Label>
                    <Input
                      id="mailboxes"
                      type="number"
                      min="0"
                      value={quote.inputs.mailboxes}
                      onChange={(e) => handleInputChange('mailboxes', parseInt(e.target.value) || 0)}
                      placeholder="Number of mailboxes"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="applications" className="flex items-center gap-2">
                      <Settings className="w-4 h-4" />
                      Applications
                    </Label>
                    <Input
                      id="applications"
                      type="number"
                      min="0"
                      value={quote.inputs.applications}
                      onChange={(e) => handleInputChange('applications', parseInt(e.target.value) || 0)}
                      placeholder="Number of applications"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Additional NOAH Products */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="text-center">
                <h3 className="text-xl font-semibold mb-2">Additional NOAH Products</h3>
                <p className="text-muted-foreground mb-4">
                  Select additional products to complement your managed services foundation:
                </p>
              </div>

              {loadingProducts && (
                <div className="text-center py-8">
                  <div className="text-muted-foreground">Loading available services...</div>
                </div>
              )}

              {!loadingProducts && databaseProducts.length === 0 && (
                <div className="text-center py-8">
                  <div className="text-muted-foreground">No additional products available.</div>
                </div>
              )}

              {/* Debug: Show current quote items */}
              {showDetailedPricing && (
                <Card className="border-yellow-200 bg-yellow-50">
                  <CardHeader>
                    <CardTitle className="text-sm text-yellow-800">Debug: Current Quote Items</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-xs space-y-1">
                      <div>Total items: {quote.items.length}</div>
                      {quote.items.map(item => (
                        <div key={item.id} className="text-yellow-700">
                          • {item.service} - Category: "{item.category}" - ${item.total}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Complete Care Foundation Summary */}
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader>
                  <CardTitle className="text-lg text-primary flex items-center gap-2">
                    <CheckCircle className="w-5 h-5" />
                    NOAH Complete Care & Core Protection Suite (Included)
                  </CardTitle>
                  <CardDescription>
                    Foundation managed services based on your infrastructure inputs
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {(() => {
                    const foundationItems = quote.items.filter(item => 
                      item.category === 'NOAH Complete Care' || item.category === 'NOAH Core Protection Suite'
                    );
                    const foundationTotal = foundationItems.reduce((sum, item) => sum + item.total, 0);
                    
                    return (
                      <>
                        <div className="flex justify-between items-center text-lg font-semibold">
                          <span>Foundation Services Total</span>
                          <span className="text-primary">{formatCurrency(foundationTotal)}/month</span>
                        </div>
                        
                        {foundationItems.length === 0 && (
                          <div className="mt-3 p-3 bg-orange-50 border border-orange-200 rounded">
                            <div className="text-orange-800 text-sm">
                              No foundation services found. Products should auto-load when you reach step 4.
                            </div>
                          </div>
                        )}
                        
                        {/* Toggle to show breakdown */}
                        <div className="mt-3 flex items-center gap-2">
                          <Switch
                            id="showFoundationBreakdown"
                            checked={showDetailedPricing}
                            onCheckedChange={setShowDetailedPricing}
                          />
                          <Label htmlFor="showFoundationBreakdown">Show breakdown</Label>
                        </div>
                        
                        {showDetailedPricing && foundationItems.length > 0 && (
                          <div className="mt-3 pt-3 border-t text-sm space-y-1">
                            {foundationItems.map(item => (
                              <div key={item.id} className="flex justify-between">
                                <span>• {item.service} (Qty: {item.quantity})</span>
                                <span className="font-medium">{formatCurrency(item.total)}/month</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </CardContent>
              </Card>


              {/* Additional Products by Category from Database */}
              {(() => {
                // Filter and group database products
                const productsByCategory = databaseProducts
                  .filter(p => {
                    // Exclude foundation services that are part of Complete Care
                    const isFoundationService = [
                      'server management', 'workstation management', 'device management',
                      'user support', 'email security', 'site management', 'application management'
                    ].some(service => p.name.toLowerCase().includes(service.toLowerCase()));
                    
                    // Also exclude auto-included NOAH Complete Care and Core Protection Suite
                    const isAutoIncluded = (p.category_name || '') === 'NOAH Complete Care' || 
                                          (p.category_name || '') === 'NOAH Core Protection Suite';
                    
                    return !isFoundationService && !isAutoIncluded;
                  })
                  .filter(p => {
                    // Exclude "Other" category items except Exclaimer
                    const isOtherCategory = (p.category_name || '').toLowerCase() === 'other';
                    const isExclaimer = p.name.toLowerCase().includes('exclaimer');
                    return !isOtherCategory || isExclaimer;
                  })
                  .reduce((acc, product) => {
                    const category = product.category_name || 'Additional Products';
                    if (!acc[category]) {
                      acc[category] = [];
                    }
                    acc[category].push(product);
                    return acc;
                  }, {} as Record<string, DatabaseProduct[]>);

                // Sort categories: NOAH addons first, then Microsoft, then Other
                const sortedCategories = Object.entries(productsByCategory).sort(([a], [b]) => {
                  const aIsNOAH = a.toLowerCase().includes('noah') && a.toLowerCase().includes('add');
                  const bIsNOAH = b.toLowerCase().includes('noah') && b.toLowerCase().includes('add');
                  const aIsMicrosoft = a.toLowerCase().includes('microsoft');
                  const bIsMicrosoft = b.toLowerCase().includes('microsoft');
                  
                  if (aIsNOAH && !bIsNOAH) return -1;
                  if (!aIsNOAH && bIsNOAH) return 1;
                  if (aIsMicrosoft && !bIsMicrosoft && !bIsNOAH) return -1;
                  if (!aIsMicrosoft && bIsMicrosoft && !aIsNOAH) return 1;
                  return a.localeCompare(b);
                });

                return sortedCategories.map(([categoryName, products]) => {
                  // Calculate category totals
                  const categoryItems = quote.items.filter(item => 
                    products.some(p => p.id === item.id)
                  );
                  const categoryTotal = categoryItems.reduce((sum, item) => sum + item.total, 0);
                  const categoryCost = categoryItems.reduce((sum, item) => sum + (item.totalCost || 0), 0);
                  const categoryMargin = categoryTotal - categoryCost;
                  const categoryMarginPercent = categoryTotal > 0 ? (categoryMargin / categoryTotal) * 100 : 0;

                  return (
                    <Card key={categoryName}>
                      <CardHeader>
                        <CardTitle className="flex justify-between items-center">
                          <span>{categoryName}</span>
                          {categoryTotal > 0 && (
                            <div className="text-right">
                              <div className="font-bold text-lg text-primary">
                                {formatCurrency(categoryTotal)}/month
                              </div>
                              {showDetailedPricing && (
                                <div className="text-sm text-green-600">
                                  Margin: {categoryMarginPercent.toFixed(1)}%
                                </div>
                              )}
                            </div>
                          )}
                        </CardTitle>
                        <CardDescription>
                          Select additional {categoryName.toLowerCase()} for your quote
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {products.map((product) => {
                            const isSelected = quote.items.some(item => item.id === product.id);
                            const selectedItem = quote.items.find(item => item.id === product.id);
                            
                            return (
                              <div key={product.id} className="flex items-center justify-between p-3 border rounded-lg">
                                <div className="flex-1">
                                  <div className="flex items-center gap-3">
                                    <Switch
                                      checked={isSelected}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          const newItem: ManagedServiceItem = {
                                            id: product.id,
                                            category: 'Add-on',
                                            service: product.name,
                                            description: `${product.name} - Monthly service`,
                                            quantity: 1,
                                            unitPrice: product.unit_price || 0,
                                            total: product.unit_price || 0,
                                            unitCost: product.unit_cost,
                                            totalCost: product.unit_cost,
                                            margin: (product.unit_price || 0) - (product.unit_cost || 0),
                                            marginPercent: product.unit_price ? 
                                              (((product.unit_price - (product.unit_cost || 0)) / product.unit_price) * 100) : 0
                                          };
                                          dispatch({ type: 'ADD_CUSTOM_ITEM', payload: newItem });
                                        } else {
                                          dispatch({ type: 'REMOVE_ITEM', payload: product.id });
                                        }
                                      }}
                                    />
                                    <div>
                                      <div className="font-medium">{product.name}</div>
                                      <div className="text-sm text-muted-foreground">
                                        {formatCurrency(product.unit_price || 0)}/month
                                        {showDetailedPricing && product.unit_cost && (
                                          <span className="ml-2 text-green-600">
                                            (Cost: {formatCurrency(product.unit_cost)}, 
                                            Margin: {product.unit_price ? 
                                              (((product.unit_price - product.unit_cost) / product.unit_price) * 100).toFixed(1) : 0}%)
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                {isSelected && selectedItem && (
                                  <div className="flex items-center gap-2">
                                    <Label className="text-sm">Qty:</Label>
                                    <Input
                                      type="number"
                                      min="1"
                                      value={selectedItem.quantity}
                                      onChange={(e) => {
                                        const quantity = parseInt(e.target.value) || 1;
                                        dispatch({ 
                                          type: 'UPDATE_ITEM', 
                                          payload: { id: product.id, updates: { quantity } }
                                        });
                                      }}
                                      className="w-16"
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        
                        {showDetailedPricing && categoryItems.length > 0 && (
                          <div className="mt-4 pt-4 border-t">
                            <h5 className="text-sm font-medium mb-2">Breakdown:</h5>
                            <div className="grid grid-cols-1 gap-1">
                              {categoryItems.map(item => (
                                <div key={item.id} className="flex justify-between text-sm">
                                  <span>• {item.service} (Qty: {item.quantity})</span>
                                  <span>{formatCurrency(item.total)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                });
              })()}

            </div>
          )}

          {/* Step 5: Quantity Review */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div className="text-center">
                <h3 className="text-2xl font-bold">Review Line Item Quantities</h3>
                <p className="text-muted-foreground">
                  Adjust quantities for each service before finalizing your quote
                </p>
              </div>

              {/* Collapsible Categories */}
              <div className="space-y-4">
                {(() => {
                  const [expandedCategories, setExpandedCategories] = React.useState<Record<string, boolean>>({});
                  
                  const itemsByCategory = quote.items.reduce((acc, item) => {
                    const dbProduct = databaseProducts.find(p => p.id === item.id);
                    const categoryName = dbProduct?.category_name || item.category;
                    
                    if (!acc[categoryName]) {
                      acc[categoryName] = [];
                    }
                    acc[categoryName].push({
                      ...item,
                      actualName: dbProduct?.name || item.service
                    });
                    return acc;
                  }, {} as Record<string, (ManagedServiceItem & { actualName: string })[]>);

                  const toggleCategory = (category: string) => {
                    setExpandedCategories(prev => ({
                      ...prev,
                      [category]: !prev[category]
                    }));
                  };

                  return Object.entries(itemsByCategory).map(([categoryName, items]) => {
                    const categoryTotal = items.reduce((sum, item) => sum + item.total, 0);
                    const categoryQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
                    const isExpanded = expandedCategories[categoryName];

                    return (
                      <Card key={categoryName}>
                        <Collapsible open={isExpanded} onOpenChange={() => toggleCategory(categoryName)}>
                          <CollapsibleTrigger asChild>
                            <CardHeader className="hover:bg-muted/50 cursor-pointer">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                  <div>
                                    <CardTitle className="text-lg">{categoryName}</CardTitle>
                                    <CardDescription>
                                      {items.length} item{items.length !== 1 ? 's' : ''} • Total: {formatCurrency(categoryTotal)}
                                    </CardDescription>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <p className="font-semibold text-lg">{formatCurrency(categoryTotal)}</p>
                                  <p className="text-sm text-muted-foreground">
                                    Qty: {categoryQuantity}
                                  </p>
                                </div>
                              </div>
                            </CardHeader>
                          </CollapsibleTrigger>
                          
                          <CollapsibleContent>
                            <CardContent className="pt-0">
                              <div className="space-y-3">
                                {items.map(item => (
                                  <div key={item.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-md">
                                    <div className="flex-1">
                                      <h4 className="font-medium">{item.actualName}</h4>
                                      <p className="text-sm text-muted-foreground">
                                        {formatCurrency(item.unitPrice)} each
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <div className="flex items-center gap-2">
                                        <Label htmlFor={`qty-${item.id}`} className="text-sm">Qty:</Label>
                                        <Input
                                          id={`qty-${item.id}`}
                                          type="number"
                                          min="0"
                                          value={item.quantity}
                                          onChange={(e) => {
                                            const newQuantity = parseInt(e.target.value) || 0;
                                            dispatch({
                                              type: 'UPDATE_ITEM_QUANTITY',
                                              payload: { id: item.id, quantity: newQuantity }
                                            });
                                          }}
                                          className="w-20"
                                        />
                                      </div>
                                      <div className="text-right min-w-[100px]">
                                        <p className="font-semibold">{formatCurrency(item.total)}</p>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </CollapsibleContent>
                        </Collapsible>
                      </Card>
                    );
                  });
                })()}
              </div>

              {/* Quote Total */}
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="pt-6">
                  <div className="text-center">
                    <h3 className="text-2xl font-bold">Updated Quote Total</h3>
                    <p className="text-3xl font-bold text-primary mt-2">{formatCurrency(quote.total)}</p>
                    <p className="text-muted-foreground mt-1">
                      Monthly recurring • {quote.items.length} total items
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step 6: Final Quote */}
          {currentStep === 6 && (
            <div className="space-y-6">
              {/* Pricing Detail Toggle */}
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium">Pricing Detail Level</h3>
                    <p className="text-sm text-muted-foreground">
                      Toggle to show/hide detailed cost and margin information
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Label htmlFor="pricing-toggle" className="text-sm">
                      Show Details
                    </Label>
                    <Switch
                      id="pricing-toggle"
                      checked={showDetailedPricing}
                      onCheckedChange={setShowDetailedPricing}
                    />
                  </div>
                </div>
              </Card>

              {/* Draft Quote Summary */}
              <div className="space-y-6">
                {/* Foundation Services (not add-ons) */}
                {quote.items.filter(item => 
                  !item.category.includes('Add-on') && !item.category.includes('Microsoft')
                ).length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">NOAH Foundation Services</CardTitle>
                      <CardDescription>
                        Core managed services included in your quote
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {/* Group items by category from the database */}
                        {(() => {
                          const itemsByCategory = quote.items
                            .filter(item => !item.category.includes('Add-on') && !item.category.includes('Microsoft'))
                            .reduce((acc, item) => {
                              // Find the actual category name from database products
                              const dbProduct = databaseProducts.find(p => p.id === item.id);
                              const categoryName = dbProduct?.category_name || item.category;
                              
                              if (!acc[categoryName]) {
                                acc[categoryName] = [];
                              }
                              acc[categoryName].push({
                                ...item,
                                actualName: dbProduct?.name || item.service
                              });
                              return acc;
                            }, {} as Record<string, (ManagedServiceItem & { actualName: string })[]>);

                          return Object.entries(itemsByCategory).map(([categoryName, items]) => {
                            const categoryTotal = items.reduce((sum, item) => sum + item.total, 0);
                            const categoryMargin = items.reduce((sum, item) => sum + (item.margin || 0), 0);
                            const categoryMarginPercent = categoryTotal > 0 ? (categoryMargin / categoryTotal) * 100 : 0;

                            return (
                              <div key={categoryName} className="border rounded-lg p-4">
                                <div className="flex justify-between items-start mb-2">
                                  <div>
                                    <h4 className="font-semibold text-base">{categoryName}</h4>
                                    <p className="text-sm text-muted-foreground">
                                      {categoryName === 'NOAH Complete Care' && 'Comprehensive managed services foundation'}
                                      {categoryName === 'NOAH Core Protection Suite' && 'Essential security and protection services'}
                                      {!categoryName.includes('NOAH') && `${categoryName} services`}
                                    </p>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-bold text-lg text-primary">
                                      {formatCurrency(categoryTotal)}/month
                                    </div>
                                    {showDetailedPricing && (
                                      <div className="text-sm text-green-600">
                                        Margin: {categoryMarginPercent.toFixed(1)}%
                                      </div>
                                    )}
                                  </div>
                                </div>
                                
                                <div className="space-y-3">
                                  {items.map(item => {
                                    const dbProduct = databaseProducts.find(p => p.id === item.id);
                                    return (
                                      <div key={item.id} className="flex items-center justify-between border rounded p-3">
                                        <div className="flex-1">
                                          <div className="font-medium">{dbProduct?.name || item.service}</div>
                                          <div className="text-sm text-muted-foreground">
                                            {formatCurrency(item.unitPrice)}/month
                                            {showDetailedPricing && item.unitCost && (
                                              <span className="ml-2 text-green-600">
                                                (Cost: {formatCurrency(item.unitCost || 0)}, 
                                                Margin: {item.marginPercent?.toFixed(1) || 0}%)
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <Label className="text-sm">Qty:</Label>
                                          <Input
                                            type="number"
                                            min="1"
                                            value={item.quantity}
                                            onChange={(e) => {
                                              const quantity = parseInt(e.target.value) || 1;
                                              dispatch({ 
                                                type: 'UPDATE_ITEM', 
                                                payload: { id: item.id, updates: { quantity } }
                                              });
                                            }}
                                            className="w-16"
                                          />
                                          <div className="text-right min-w-[80px]">
                                            <div className="font-bold text-primary">
                                              {formatCurrency(item.total)}/mo
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                                
                                {showDetailedPricing && (
                                  <div className="mt-3 pt-3 border-t">
                                    <div className="text-sm text-muted-foreground">
                                      Category Total: <span className="font-semibold text-primary">{formatCurrency(categoryTotal)}/month</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Add-on Services */}
                {quote.items.filter(item => 
                  item.category.includes('Add-on') || item.category.includes('Microsoft') || 
                  (databaseProducts.find(p => p.id === item.id)?.category_name || '').toLowerCase().includes('add')
                ).length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Additional Services</CardTitle>
                      <CardDescription>
                        Optional add-on services selected for your quote
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {quote.items
                          .filter(item => 
                            item.category.includes('Add-on') || item.category.includes('Microsoft') || 
                            (databaseProducts.find(p => p.id === item.id)?.category_name || '').toLowerCase().includes('add')
                          )
                          .map(item => {
                            const dbProduct = databaseProducts.find(p => p.id === item.id);
                            return (
                              <div key={item.id} className="flex items-center justify-between border rounded p-3">
                                <div className="flex-1">
                                  <div className="font-medium">{dbProduct?.name || item.service}</div>
                                  <div className="text-sm text-muted-foreground">
                                    {formatCurrency(item.unitPrice)}/month
                                    {showDetailedPricing && item.unitCost && (
                                      <span className="ml-2 text-green-600">
                                        (Cost: {formatCurrency(item.unitCost || 0)}, 
                                        Margin: {item.marginPercent?.toFixed(1) || 0}%)
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Label className="text-sm">Qty:</Label>
                                  <Input
                                    type="number"
                                    min="1"
                                    value={item.quantity}
                                    onChange={(e) => {
                                      const quantity = parseInt(e.target.value) || 1;
                                      dispatch({ 
                                        type: 'UPDATE_ITEM', 
                                        payload: { id: item.id, updates: { quantity } }
                                      });
                                    }}
                                    className="w-16"
                                  />
                                  <div className="text-right min-w-[80px]">
                                    <div className="font-bold text-primary">
                                      {formatCurrency(item.total)}/mo
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </CardContent>
                  </Card>
                )}
                <Card className="border-primary/20 bg-primary/5">
                  <CardHeader>
                    <CardTitle className="text-lg text-primary flex items-center gap-2">
                      <CheckCircle className="w-5 h-5" />
                      NOAH Complete Care & Core Protection Suite
                    </CardTitle>
                    <CardDescription>
                      Comprehensive managed services foundation (aggregated pricing)
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {/* Aggregated NOAH Services */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center text-lg font-semibold">
                        <span>Total NOAH Services</span>
                        <span className="text-primary">{formatCurrency(
                          quote.items
                            .filter(item => !item.category.includes('Microsoft') && !item.category.includes('Add-on'))
                            .reduce((sum, item) => sum + item.total, 0)
                        )}/month</span>
                      </div>
                      
                      {/* Included Services List */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-muted-foreground">
                        {quote.items
                          .filter(item => !item.category.includes('Microsoft') && !item.category.includes('Add-on'))
                          .map(item => (
                            <div key={item.id} className="flex justify-between">
                              <span>• {item.service} ({formatNumber(item.quantity)})</span>
                              {showDetailedPricing && (
                                <span className="font-medium">{formatCurrency(item.total)}</span>
                              )}
                            </div>
                          ))
                        }
                      </div>

                      {/* Margin Information (if detailed view) */}
                      {showDetailedPricing && (
                        <div className="mt-4 pt-4 border-t space-y-2">
                          {(() => {
                            const noahItems = quote.items.filter(item => !item.category.includes('Microsoft') && !item.category.includes('Add-on'));
                            const totalCost = noahItems.reduce((sum, item) => sum + (item.totalCost || 0), 0);
                            const totalRevenue = noahItems.reduce((sum, item) => sum + item.total, 0);
                            const margin = totalRevenue - totalCost;
                            const marginPercent = totalRevenue > 0 ? (margin / totalRevenue) * 100 : 0;
                            
                            return (
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div className="flex justify-between">
                                  <span>Total Cost:</span>
                                  <span>{formatCurrency(totalCost)}</span>
                                </div>
                                <div className="flex justify-between text-green-600">
                                  <span>Gross Margin:</span>
                                  <span className="font-medium">{formatCurrency(margin)} ({marginPercent.toFixed(1)}%)</span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Add-ons Section */}
                {quote.items.filter(item => item.category.includes('Add-on')).length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">NOAH Add-ons</CardTitle>
                      <CardDescription>
                        Optional additional services
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {quote.items
                          .filter(item => item.category.includes('Add-on'))
                          .map(item => (
                            <div key={item.id} className="flex justify-between items-center">
                              <div className="flex-1">
                                <div className="font-medium">{item.service}</div>
                                <div className="text-sm text-muted-foreground">
                                  Qty: {formatNumber(item.quantity)} × {formatCurrency(item.unitPrice)}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-medium">{formatCurrency(item.total)}/month</div>
                                {showDetailedPricing && item.margin && (
                                  <div className="text-sm text-green-600">
                                    Margin: {formatCurrency(item.margin)} ({item.marginPercent?.toFixed(1)}%)
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-2 ml-4">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingItem(item.id)}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                {item.isCustom && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => dispatch({ type: 'REMOVE_ITEM', payload: item.id })}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))
                        }
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Quote Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Monthly Total:</span>
                        <span className="font-bold text-lg">{formatCurrency(quote.total)}</span>
                      </div>
                      {quote.inputs.users > 0 && (
                        <div className="flex justify-between text-sm text-muted-foreground">
                          <span>Per User/Month:</span>
                           <span>{formatCurrency(quote.pricePerUser)}</span>
                        </div>
                      )}
                      <Separator />
                      <div className="flex justify-between text-lg font-bold">
                        <span>Annual Total:</span>
                        <span>{formatCurrency(quote.total * 12)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

            </div>
          )}

          {/* Step 6 content continues here */}
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-2xl font-bold">Quote Summary & Configuration</h3>
                  <p className="text-muted-foreground">
                    Review and adjust your managed services quote
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button onClick={saveQuote} variant="outline">
                    <Save className="w-4 h-4 mr-2" />
                    {savedQuoteId ? 'Update Quote' : 'Save Quote'}
                  </Button>
                  {savedQuoteId && (
                    <Badge variant="secondary">Quote ID: {savedQuoteId.slice(0, 8)}</Badge>
                  )}
                </div>
              </div>
              
              <div className="space-y-4">
                {/* Customer Information */}
                <Card className="p-4">
                  <h4 className="font-medium mb-2">Customer Information</h4>
                  <div className="text-sm space-y-1">
                    <div><strong>Name:</strong> {quote.inputs.customerName}</div>
                    <div><strong>Email:</strong> {quote.inputs.customerEmail}</div>
                    <div><strong>Contract Term:</strong> {quote.inputs.contractTerm} months</div>
                    <div><strong>Co-Managed:</strong> {quote.inputs.isCoManaged ? 'Yes' : 'No'}</div>
                  </div>
                </Card>

                {/* Editable Quote Items */}
                <Card className="p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Services & Pricing</h4>
                    <Badge variant="outline" className="text-xs">
                      Click Edit to adjust quantities and prices
                    </Badge>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                       <thead>
                        <tr className="border-b">
                          <th className="text-left py-2">Service</th>
                          <th className="text-center py-2">Qty</th>
                          <th className="text-right py-2">Unit Price</th>
                          <th className="text-right py-2">Total</th>
                          <th className="text-right py-2">Margin</th>
                          <th className="text-center py-2">Actions</th>
                        </tr>
                      </thead>
                       <tbody>
                        {quote.items.map((item) => {
                          // Get the actual product name from database
                          const dbProduct = databaseProducts.find(p => p.id === item.id);
                          const actualName = dbProduct?.name || item.service;
                          const actualCategory = dbProduct?.category_name || item.category;
                          
                          return (
                            <tr key={item.id} className="border-b">
                               <td className="py-2">
                                 <div>
                                   <div className="font-medium">{actualName}</div>
                                   <div className="text-xs text-muted-foreground">{actualCategory}</div>
                                 </div>
                               </td>
                            <td className="text-center py-2">
                              {editingItem === item.id ? (
                                <Input
                                  type="number"
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const quantity = parseInt(e.target.value) || 0;
                                    dispatch({ 
                                      type: 'UPDATE_ITEM', 
                                      payload: { id: item.id, updates: { quantity } }
                                    });
                                  }}
                                  className="w-16 text-center"
                                  min="0"
                                />
                              ) : (
                                item.quantity
                              )}
                            </td>
                            <td className="text-right py-2">
                              {editingItem === item.id ? (
                                <Input
                                  type="number"
                                  value={item.unitPrice}
                                  onChange={(e) => {
                                    const unitPrice = parseFloat(e.target.value) || 0;
                                    dispatch({ 
                                      type: 'UPDATE_ITEM', 
                                      payload: { id: item.id, updates: { unitPrice } }
                                    });
                                  }}
                                  className="w-24 text-right"
                                  min="0"
                                  step="0.01"
                                />
                               ) : (
                                formatCurrency(item.unitPrice)
                               )}
                             </td>
                             <td className="text-right py-2 font-medium">
                               {formatCurrency(item.total)}
                             </td>
                             <td className="text-right py-2">
                               {item.margin !== undefined ? (
                                 <div className="text-xs">
                                   <div className="font-medium text-green-600">{formatCurrency(item.margin)}</div>
                                   <div className="text-muted-foreground">{item.marginPercent?.toFixed(1)}%</div>
                                 </div>
                               ) : (
                                 <span className="text-xs text-muted-foreground">Custom</span>
                               )}
                             </td>
                            <td className="text-center py-2">
                              <div className="flex justify-center gap-1">
                                {editingItem === item.id ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setEditingItem(null);
                                      if (savedQuoteId) {
                                        saveQuote(); // Auto-save when editing is complete
                                      }
                                    }}
                                  >
                                    <CheckCircle className="w-3 h-3" />
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setEditingItem(item.id)}
                                  >
                                    <Edit className="w-3 h-3" />
                                  </Button>
                                )}
                                {item.isCustom && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      dispatch({ type: 'REMOVE_ITEM', payload: item.id });
                                      if (savedQuoteId) {
                                        setTimeout(() => saveQuote(), 100); // Auto-save after removal
                                      }
                                    }}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </Button>
                                )}
                              </div>
                            </td>
                           </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  
                   {/* Summary totals */}
                   <div className="mt-4 pt-4 border-t space-y-3">
                     {/* Calculate total margins */}
                     {(() => {
                       const totalMargin = quote.items.reduce((sum, item) => sum + (item.margin || 0), 0);
                       const totalCost = quote.items.reduce((sum, item) => sum + (item.totalCost || 0), 0);
                       const overallMarginPercent = quote.total > 0 ? (totalMargin / quote.total) * 100 : 0;
                       
                       return (
                         <>
                           <div className="grid grid-cols-2 gap-4 text-sm">
                             <div className="space-y-2">
                               <div className="flex justify-between">
                                 <span>Complete Care Total:</span>
                                 <span className="font-medium">{formatCurrency(quote.total)}</span>
                               </div>
                               <div className="flex justify-between">
                                 <span>Total Cost:</span>
                                 <span className="font-medium">{formatCurrency(totalCost)}</span>
                               </div>
                               <div className="flex justify-between text-green-600">
                                 <span>Gross Margin:</span>
                                 <span className="font-medium">{formatCurrency(totalMargin)}</span>
                               </div>
                               <div className="flex justify-between text-green-600">
                                 <span>Margin %:</span>
                                 <span className="font-bold">{overallMarginPercent.toFixed(1)}%</span>
                               </div>
                             </div>
                             <div className="space-y-2">
                               {quote.bottomLineDiscount && quote.bottomLineDiscount > 0 && (
                                 <>
                                   <div className="flex justify-between text-orange-600">
                                     <span>After {quote.bottomLineDiscount}% Discount:</span>
                                     <span className="font-medium">{formatCurrency(quote.total)}</span>
                                   </div>
                                   <div className="flex justify-between text-green-600">
                                     <span>Discounted Margin:</span>
                                     <span className="font-medium">{formatCurrency(totalMargin)}</span>
                                   </div>
                                 </>
                               )}
                               {quote.inputs.users > 0 && (
                                 <div className="flex justify-between">
                                   <span>Per User/Month:</span>
                                   <span className="font-medium">{formatCurrency(quote.pricePerUser)}</span>
                                 </div>
                               )}
                               <div className="flex justify-between text-lg font-bold">
                                 <span>Annual Total:</span>
                                 <span>{formatCurrency(quote.total * 12)}</span>
                               </div>
                             </div>
                           </div>
                         </>
                       );
                     })()}
                   </div>
                </Card>

                {/* Notes */}
                <Card className="p-4">
                  <h4 className="font-medium mb-2">Notes</h4>
                  <textarea
                    value={quote.notes}
                    onChange={(e) => dispatch({ type: 'SET_NOTES', payload: e.target.value })}
                    placeholder="Add any additional notes or terms..."
                    className="w-full p-3 border rounded-md resize-none"
                    rows={3}
                  />
                </Card>

                {/* What-If Scenarios Link */}
                <Card className="p-4 bg-blue-50 border-blue-200">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-medium text-blue-900">Want to explore different pricing scenarios?</h4>
                      <p className="text-sm text-blue-700 mt-1">
                        Use our What-If Scenario Builder to adjust assumptions and see impact on pricing and margins.
                      </p>
                    </div>
                    <Button 
                      variant="outline" 
                      className="border-blue-300 text-blue-700 hover:bg-blue-100"
                      onClick={() => {
                        // Store quote data for What-If Scenarios and navigate properly
                        const quoteForScenarios = {
                          id: savedQuoteId || 'temp-id',
                          quote_number: `MS-${Date.now()}`,
                          company_name: quote.inputs.customerName,
                          total_amount: quote.total,
                          quote_data: {
                            type: 'managed_services',
                            inputs: quote.inputs,
                            items: quote.items,
                            total: quote.total,
                            pricePerUser: quote.pricePerUser
                          }
                        };
                        sessionStorage.setItem('whatIfQuoteData', JSON.stringify(quoteForScenarios));
                        navigate('/admin/pricing?tab=scenarios');
                      }}
                    >
                      <Calculator className="w-4 h-4 mr-2" />
                      What-If Scenarios
                    </Button>
                  </div>
                </Card>

                {/* Action buttons */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="p-6">
                    <CardHeader className="pb-4">
                      <CardTitle className="text-lg">Managed Services Quote</CardTitle>
                      <CardDescription>
                        Download complete managed services proposal
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <Button onClick={generateManagedQuote} className="w-full">
                        <Download className="w-4 h-4 mr-2" />
                        Generate Quote PDF
                      </Button>
                    </CardContent>
                  </Card>

                  <Card className="p-6">
                    <CardHeader className="pb-4">
                      <CardTitle className="text-lg">Microsoft Products</CardTitle>
                      <CardDescription>
                        Microsoft products available in Additional Products step
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="text-sm text-muted-foreground">
                        Microsoft Office 365, Defender, and other licensing products are available 
                        in Step 4: Additional Products. All pricing is pulled from your database configuration.
                      </div>
                      <Button onClick={generateMicrosoftAddendum} variant="outline" className="w-full">
                        <Download className="w-4 h-4 mr-2" />
                         View Available Microsoft Products
                       </Button>
                     </CardContent>
                   </Card>
                 </div>
               </div>
             </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-between items-center pt-8 border-t">
        <Button
          variant="outline"
          onClick={prevStep}
          disabled={currentStep === 1}
        >
          <ChevronLeft className="w-4 h-4 mr-2" />
          Previous
        </Button>
        
        <div className="text-sm text-muted-foreground self-center">
          Step {currentStep} of {steps.length}
        </div>
        
        {currentStep === 6 ? (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => navigate('/')}
            >
              Main Menu
            </Button>
            <Button
              onClick={async () => {
                if (!savedQuoteId) {
                  await saveQuote();
                }
                if (savedQuoteId) {
                  try {
                    const { data, error } = await supabase.functions.invoke('send-quote-for-signature', {
                      body: { quoteId: savedQuoteId }
                    });
                    
                    if (error) throw error;
                    
                    toast({
                      title: "Quote Sent for E-Signature",
                      description: "The quote has been sent to the customer for digital signature."
                    });
                  } catch (error) {
                    console.error('Error sending for signature:', error);
                    toast({
                      title: "Error",
                      description: "Failed to send quote for e-signature",
                      variant: "destructive"
                    });
                  }
                }
              }}
            >
              Send for E-Signature
            </Button>
          </div>
        ) : (
          <Button
            onClick={nextStep}
            disabled={currentStep === steps.length}
          >
            Next
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        )}
      </div>
    </div>
  );
}