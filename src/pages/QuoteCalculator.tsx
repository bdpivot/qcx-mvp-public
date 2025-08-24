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
import { ProductPricingManager } from '@/components/ProductPricingManager';
import { QuoteTemplateManager } from '@/components/QuoteTemplateManager';
import { QuotePreview } from '@/components/QuotePreview';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { FileText, Calculator, Users, Server, Mail, Building, Download, Send, Percent, Settings, Signature, PenTool, Eye } from 'lucide-react';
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

// PDF Generator Class
class PDFGenerator {
  private static instance: PDFGenerator;
  
  static getInstance(): PDFGenerator {
    if (!PDFGenerator.instance) {
      PDFGenerator.instance = new PDFGenerator();
    }
    return PDFGenerator.instance;
  }

  async generateQuotePDF(quote: Quote, documentType: 'order' | 'addendum', adminConfig: AdminConfig): Promise<void> {
    const content = this.generateQuoteHTML(quote, documentType, adminConfig);
    const filename = documentType === 'order' ? 
      `Order-Form-${quote.customerName || 'Draft'}` : 
      `Microsoft-Addendum-${quote.customerName || 'Draft'}`;
    await this.generatePDF(content, filename);
  }

  generateQuoteHTML(quote: Quote, documentType: 'order' | 'addendum', adminConfig: AdminConfig): string {
    // Sanitize all user inputs to prevent XSS
    const safeCustomerName = escapeHtml(quote.customerName || 'Draft Customer');
    const safeCustomerEmail = escapeHtml(quote.customerEmail || '');
    const safeCreatedDate = escapeHtml(quote.createdDate || new Date().toLocaleDateString());
    const safeNotes = escapeHtml(quote.notes || '');
    
    // Separate items based on document type
    const { mspItems, microsoftItems } = separateMicrosoftProducts(quote.items);
    const itemsToShow = documentType === 'order' ? mspItems : microsoftItems;
    const documentTitle = documentType === 'order' ? 'Order Form' : 'Microsoft Products Addendum';
    
    const itemsSubtotal = itemsToShow.reduce((sum, item) => sum + item.total, 0);
    const itemsTax = calculateTax(itemsToShow, adminConfig.taxRate, adminConfig.nonTaxableCategories);
    const itemsTotal = itemsSubtotal + itemsTax;
    
    // Get term language based on contract term
    const getTermLanguage = (contractTerm: string) => {
      switch (contractTerm) {
        case '12':
          return `The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of one (1) year from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive one (1) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.`;
        case '24':
          return `The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of two (2) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive two (2) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.`;
        case '36':
          return `The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of three (3) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive three (3) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.`;
        case '39':
          return `A Trial Period will exist for the first 90 days of this Agreement. The "Trial Period" shall mean the initial ninety (90) day period commencing on the Commencement Date. Either party may terminate this Agreement at the end of the Trial Period by providing not less than thirty (30) days' prior written notice to the other party. Unless so terminated, upon expiration of the Trial Period, this Order Form shall automatically renew for an initial three (3) year term (the "Initial Term"). Upon expiration of the Initial Term, this Order Form shall automatically renew for successive three (3) year renewal terms (each, a "Renewal Term"), unless either party provides written notice of non-renewal at least thirty (30) days prior to the expiration of the then-current term. The Trial Period, Initial Term, and any Renewal Terms are collectively referred to as the "Term."

For the avoidance of doubt, the defined Term in this Order Form shall supersede and replace the term and renewal provisions set forth in Section 2.1 of the Managed Services Terms and Conditions, but the remainder of Section 2 (including Sections 2.2 through 2.4) shall remain in effect.`;
        default:
          return `The Term of this Agreement is set forth in the Managed Services Terms and Conditions.`;
      }
    };
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${documentTitle} - ${safeCustomerName}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; font-size: 12px; }
          .header { margin-bottom: 20px; }
          .intro-text { margin-bottom: 20px; }
          .customer-info { margin: 20px 0; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f5f5f5; font-weight: bold; }
          .total-section { margin: 20px 0; text-align: right; }
          .notes { margin: 20px 0; }
          .legal-section { margin: 20px 0; }
          .signature-section { margin: 30px 0; page-break-inside: avoid; }
          .signature-box { border-bottom: 1px solid #333; height: 50px; margin: 10px 0; position: relative; width: 300px; display: inline-block; }
          .signature-label { position: absolute; bottom: -20px; font-size: 10px; }
          .initial-box { border-bottom: 1px solid #333; height: 30px; width: 50px; display: inline-block; margin: 0 10px 0 0; }
          .flex-signature { display: flex; justify-content: space-between; align-items: end; margin: 20px 0; }
          .section-header { font-weight: bold; margin: 20px 0 10px 0; }
          .initial-placeholder { background-color: #f0f0f0; padding: 2px 4px; border: 1px solid #ccc; font-size: 10px; }
          p { margin: 10px 0; }
          .address-section { margin: 10px 0; }
        </style>
      </head>
      <body>
        <div class="intro-text">
          This Order Form ("Order Form") between Cooperative Systems, LLC ("Cooperative Systems") and the undersigned client ("Client") governs Client's access to and use of the Noah Managed Services (as defined herein). This Order Form is subject to the Managed Services Terms and Conditions, which are accessible at: https://coopsys.com/ms-terms-and-conditions. <span class="initial-placeholder">[[t|1|r:1|n:Initial Here]]</span>
        </div>
        
        <p>This Order Form, the Managed Services Terms and Conditions, and any attachments, addendums and/or schedules thereto, are collectively defined as the "Agreement." All capitalized terms used herein and not defined shall have the meaning as ascribed in the Managed Services Terms and Conditions.</p>
        
        <div class="section-header">1. PRODUCTS AND SERVICES:</div>
        <p>Pursuant to and in accordance with the terms of the Agreement, Client agrees to purchase, and Cooperative Systems agrees to provide, the Deliverables listed below.</p>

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

        <div class="section-header">2. TERM:</div>
        <p>${getTermLanguage(quote.contractTerm?.toString() || '36')}</p>

        <div class="section-header">3. CLIENT INFORMATION</div>
        <p>Cooperative Systems shall send all <strong>notices</strong> under the Agreement to Client at:</p>
        <div class="address-section">
          <p>_________________________________</p>
          <p>_________________________________</p>
          <p>_________________________________</p>
          <p>ATTN: _________________________</p>
          <p>Email: _________________________</p>
        </div>

        <p>Cooperative Systems shall send all <strong>invoices</strong> under the Agreement to Client at:</p>
        <div class="address-section">
          <p>_________________________________</p>
          <p>_________________________________</p>
          <p>_________________________________</p>
          <p>ATTN: _________________________</p>
          <p>Email: _________________________</p>
        </div>

        <div class="section-header">4. ADDITIONAL TERMS AND CONDITIONS</div>
        
        <p><strong>(a)</strong> To the extent Client has purchased Cooperative Systems' hosting platform and services "Managed Windows Virtual Private Server," Client agrees that:</p>
        <p style="margin-left: 20px;"><strong>(i)</strong> The provision of Managed Windows Virtual Private Server is subject to and contingent upon on Client's compliance with Cooperative Systems' Acceptable Use Policy (accessible at: https://coopsys.com/aup). <span class="initial-placeholder">[[t|1|r:1|n:Initial Here]]</span></p>
        <p style="margin-left: 20px;"><strong>(ii)</strong> Managed Windows Virtual Private Server will be provided pursuant to Cooperative Systems' Datacenter Hosting Service Level Agreement (accessible at: https://coopsys.com/datacenter-sla). <span class="initial-placeholder">[[t|1|r:1|n:Initial Here]]</span></p>
        
        <p><strong>(b)</strong> Cooperative Systems will provide Support for the Services as set forth in the Managed Services Terms and Conditions and in accordance with the fees and procedure described in the Support Response Guidelines (accessible at: https://coopsys.com/support-response-guidelines), which is hereby incorporated into this Agreement by reference. <span class="initial-placeholder">[[t|1|r:1|n:Initial Here]]</span></p>
        
        <p><strong>(c)</strong> If Client has not elected to purchase Cooperative Systems' premium level of cyber security protections and support, Client hereby acknowledges it has opted-out of and shall not be entitled to such premium level cyber security protections and support, and Client shall only be entitled to the lower level of cyber security protections Client has chosen to purchase as set out in the Order Form (if any). <span class="initial-placeholder">[[t|1|r:1|n:Initial Here]]</span></p>
        
        <p><strong>(d)</strong> Client shall make regular payments of Service Fees and other amounts due to Cooperative Systems under this Agreement by automatic debit entries to Client's bank account. Client hereby authorizes Cooperative Systems to initiate such automatic debit entries in accordance with the terms of this Agreement and instructions listed and attached hereto as "Attachment 1."</p>
        
        <p><strong>(e)</strong> By executing this Order Form, Client and Cooperative Systems each agree to, and confirm their intent to be bound by the terms of the Agreement, the Managed Services Terms and Conditions, the Acceptable Use Policy (if applicable, as described above), the Service Level Agreement (if applicable, as described above), and the Support Response Guidelines. In the event of a conflict between the terms of this Order Form and the Managed Services Terms and Conditions, this Order Form shall govern.</p>
        
        <p><strong>(f)</strong> This Order Form may not be amended unless mutually agreed upon by the parties in writing which expressly references this Order Form. Each party represents and warrants that they have all necessary right, title, and interest to bind the applicable entity on whose behalf they are signing. Each party agrees that digitally scanned or other electronic copies of signatures shall be valid and binding as originals.</p>
        
        <p><strong>(g)</strong> If Client elects to purchase any Microsoft products, such Microsoft products shall be provided subject to and in accordance with the Microsoft Products Addendum executed by the Parties and incorporating this Order Form by reference. <span class="initial-placeholder">[[t|1|r:1|n:Initial Here]]</span></p>

        ${safeNotes ? `
          <div class="notes">
            <div class="section-header">Additional Notes:</div>
            <p>${safeNotes}</p>
          </div>
        ` : ''}

        <div class="signature-section">
          <p><strong>IN WITNESS WHEREOF, the parties hereto have caused this Order Form to be signed by their duly authorized representatives as of the Effective Date.</strong></p>
          
          <div class="flex-signature">
            <div style="flex: 1;">
              <p><strong>CLIENT:</strong></p>
              <div class="signature-box">
                <div class="signature-label">Signature</div>
              </div>
              <p>Print Name: _______________________</p>
              <p>Title: _____________________________</p>
              <p>Date: _____________________________</p>
            </div>
            <div style="flex: 1; margin-left: 40px;">
              <p><strong>COOPERATIVE SYSTEMS, LLC:</strong></p>
              <div class="signature-box">
                <div class="signature-label">Signature</div>
              </div>
              <p>Print Name: _______________________</p>
              <p>Title: _____________________________</p>
              <p>Date: _____________________________</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private async generatePDF(content: string, filename: string): Promise<void> {
    try {
      console.log('Generating PDF:', filename);
      
      const response = await supabase.functions.invoke('generate-pdf', {
        body: {
          htmlContent: content,
          filename: filename.replace(/[^a-z0-9]/gi, '_')
        }
      });

      if (response.error) {
        throw new Error(response.error.message || 'PDF generation failed');
      }

      // Get the PDF blob from the response
      const pdfBlob = new Blob([response.data], { type: 'application/pdf' });
      
      // Create download link
      const url = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename}.pdf`;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up
      window.URL.revokeObjectURL(url);
      
      console.log('PDF downloaded successfully');
    } catch (error) {
      console.error('PDF generation error:', error);
      
      // Fallback to print window if PDF generation fails
      this.openPrintWindowFallback(content, filename);
    }
  }

  private openPrintWindowFallback(content: string, filename: string): void {
    try {
      const printWindow = window.open('', '_blank', 'noopener,noreferrer');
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
  const { isAdmin } = useAuth();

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
      const { data, error } = await supabase
        .from('quotes')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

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

  const pdfGenerator = PDFGenerator.getInstance();

  const handleLoadQuote = (savedQuote: any) => {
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
      await pdfGenerator.generateQuotePDF(quote, documentType, adminConfig);
    } catch (error) {
      console.error('PDF generation error:', error);
      toast({
        title: "PDF Generation Failed",
        description: "There was an error generating the PDF. Please try again.",
        variant: "destructive"
      });
    }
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
      
      try {
        const response = await supabase.functions.invoke('generate-pdf', {
          body: {
            htmlContent: htmlContent,
            filename: documentType === 'order' ? 
              `Order-Form-${quote.customerName || 'Draft'}` : 
              `Microsoft-Addendum-${quote.customerName || 'Draft'}`
          }
        });

        if (response.error) {
          throw new Error(response.error.message || 'PDF generation failed');
        }

        // Return the PDF blob for further processing
        return new Blob([response.data], { type: 'application/pdf' });
      } catch (error) {
        console.error('PDF generation failed:', error);
        throw error;
      }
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
      const content = pdfGenerator.generateQuoteHTML(quote, documentType, adminConfig);
      const filename = documentType === 'order' ? 
        `Order-Form-${quote.customerName || 'Draft'}` : 
        `Microsoft-Addendum-${quote.customerName || 'Draft'}`;

      const response = await supabase.functions.invoke('generate-pdf', {
        body: {
          htmlContent: content,
          filename: filename
        }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      // Convert response to blob and open in new tab
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');

      toast({
        title: "Preview Opened",
        description: "PDF preview opened in new tab",
      });
    } catch (error) {
      console.error('PDF preview failed:', error);
      toast({
        title: "Preview Failed",
        description: "There was an error previewing the PDF. Please try again.",
        variant: "destructive",
      });
    }
  };

        const response = await signwellAPI.createSigningRequest(signwellRequest);
        
        toast({
          title: "Document Sent for Signature",
          description: `${quote.customerName} will receive an email with the signing link.`,
        });

        // Optionally open the signing URL
        if (response.signing_url) {
          window.open(response.signing_url, '_blank', 'noopener,noreferrer');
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
                <div>
                  <Label htmlFor="contractTerm">Contract Term</Label>
                  <Select
                    value={quote.contractTerm?.toString() || '36'}
                    onValueChange={(value) => dispatch({ 
                      type: 'SET_CONTRACT_TERM', 
                      payload: Number(value) as 12 | 24 | 36 | 39 
                    })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12">12 Months</SelectItem>
                      <SelectItem value="24">24 Months</SelectItem>
                      <SelectItem value="36">36 Months</SelectItem>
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
        {showTemplateManager && isAdmin && (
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