import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency, separateMicrosoftProducts } from '@/lib/formatters';
import { getDisplayName, groupItemsByCategory, getCategoryTotals, loadDetailLevelPreference, saveDetailLevelPreference } from '@/lib/quoteDisplayUtils';
import { Calculator, Download, Upload, Copy, List, Grid } from 'lucide-react';

interface PricingProduct {
  id: string;
  category: string;
  productName: string;
  ourCost: number;
  customerPrice: number;
  pricingModel: string;
  primaryVendor?: string;
  isActive: boolean;
}

interface CalculationItem {
  productId: string;
  product: PricingProduct;
  quantity: number;
  total: number;
}

const defaultProducts: PricingProduct[] = [
  // NOAH Complete Care
  { id: '1', category: 'NOAH Complete Care', productName: 'NOAH Complete Care - Server', ourCost: 71.48, customerPrice: 193.00, pricingModel: 'per server', isActive: true },
  { id: '2', category: 'NOAH Complete Care', productName: 'NOAH Complete Care - User', ourCost: 39.31, customerPrice: 106.15, pricingModel: 'per user', isActive: true },
  { id: '3', category: 'NOAH Complete Care', productName: 'NOAH Complete Care - Site', ourCost: 71.48, customerPrice: 193.00, pricingModel: 'per site', isActive: true },
  { id: '4', category: 'NOAH Complete Care', productName: 'NOAH Complete Care - User (low use)', ourCost: 19.66, customerPrice: 53.08, pricingModel: 'per user (low use)', isActive: true },
  
  // NOAH Core Protection Suite
  { id: '5', category: 'NOAH Core Protection Suite', productName: 'NOAH Core Protection Suite', ourCost: 7.25, customerPrice: 16.00, pricingModel: 'per device', isActive: true },
  { id: '6', category: 'NOAH Core Protection Suite', productName: 'NOAH Email Security', ourCost: 2.48, customerPrice: 5.00, pricingModel: 'per mailbox', isActive: true },
  { id: '7', category: 'NOAH Core Protection Suite', productName: 'NOAH IT Governance and Risk Mitigation', ourCost: 0.20, customerPrice: 0.40, pricingModel: 'per device', isActive: true },
  { id: '8', category: 'NOAH Core Protection Suite', productName: 'NOAH Backup for Office 365', ourCost: 2.93, customerPrice: 6.00, pricingModel: 'per mailbox', isActive: true },
  { id: '9', category: 'NOAH Core Protection Suite', productName: 'NOAH SAFE - Security Awareness Training', ourCost: 0.79, customerPrice: 1.60, pricingModel: 'per user', isActive: true },
  { id: '10', category: 'NOAH Core Protection Suite', productName: 'NOAH SaaS Application Discovery', ourCost: 0.85, customerPrice: 5.00, pricingModel: 'per user', isActive: true },
  { id: '11', category: 'NOAH Core Protection Suite', productName: 'NOAH Dark Web Scanning', ourCost: 27.27, customerPrice: 55.00, pricingModel: 'per domain', isActive: true },
  { id: '12', category: 'NOAH Core Protection Suite', productName: 'NOAH Cloud Backup - (Local NAS w/Cloud)', ourCost: 45.00, customerPrice: 150.00, pricingModel: 'per server', isActive: true },
  
  // NOAH Add-ons
  { id: '13', category: 'NOAH Add-ons', productName: 'NOAH ReConnect Internet Failover - Up to 1GB', ourCost: 9.50, customerPrice: 30.00, pricingModel: 'per site', isActive: true },
  { id: '14', category: 'NOAH Add-ons', productName: 'NOAH Business Phone System Support', ourCost: 2.00, customerPrice: 5.00, pricingModel: 'per user', isActive: true },
  { id: '15', category: 'NOAH Add-ons', productName: 'NOAH CSM - 365 Day Log Retention', ourCost: 16.00, customerPrice: 32.00, pricingModel: 'per user', isActive: true },
  { id: '16', category: 'NOAH Add-ons', productName: 'NOAH PassPortal Centralized Password Management', ourCost: 1.00, customerPrice: 5.00, pricingModel: 'per user', isActive: true },
  { id: '17', category: 'NOAH Add-ons', productName: 'NOAH Multi-Factor Authentication (Duo MFA)', ourCost: 2.40, customerPrice: 4.00, pricingModel: 'per user', isActive: true },
  { id: '18', category: 'NOAH Add-ons', productName: 'NOAH Privileged Access Management (PAM)', ourCost: 0.85, customerPrice: 2.00, pricingModel: 'per device', isActive: true },
  { id: '19', category: 'NOAH Add-ons', productName: 'NOAH Ticketing (Streamline IT)', ourCost: 50.00, customerPrice: 100.00, pricingModel: 'per account', isActive: true },
  { id: '20', category: 'NOAH Add-ons', productName: 'NOAH Firewall, Router & Switch Monitoring', ourCost: 6.00, customerPrice: 12.00, pricingModel: 'per net device', isActive: true },
  
  // Microsoft Additions
  { id: '21', category: 'Microsoft Additions', productName: 'Microsoft Exchange Online (Plan 1)', ourCost: 3.84, customerPrice: 4.80, pricingModel: 'per mailbox', primaryVendor: 'Office 365', isActive: true },
  { id: '22', category: 'Microsoft Additions', productName: 'Microsoft Exchange Online (Plan 2)', ourCost: 7.68, customerPrice: 9.60, pricingModel: 'per mailbox', primaryVendor: 'Office 365', isActive: true },
  { id: '23', category: 'Microsoft Additions', productName: 'Microsoft 365 Business Basic', ourCost: 5.76, customerPrice: 7.20, pricingModel: 'per user', primaryVendor: 'Office 365', isActive: true },
  { id: '24', category: 'Microsoft Additions', productName: 'Microsoft 365 Business Standard', ourCost: 12.00, customerPrice: 15.00, pricingModel: 'per mailbox', primaryVendor: 'Office 365', isActive: true },
  { id: '25', category: 'Microsoft Additions', productName: 'Microsoft 365 Business Premium', ourCost: 21.12, customerPrice: 26.40, pricingModel: 'per mailbox', primaryVendor: 'Office 365', isActive: true },
  { id: '26', category: 'Microsoft Additions', productName: 'Microsoft 365 E3', ourCost: 34.56, customerPrice: 43.20, pricingModel: 'per mailbox', primaryVendor: 'Office 365', isActive: true },
  { id: '27', category: 'Microsoft Additions', productName: 'Microsoft Teams Rooms Pro', ourCost: 38.40, customerPrice: 48.00, pricingModel: 'per user', primaryVendor: 'Office 365', isActive: true },
  { id: '28', category: 'Microsoft Additions', productName: 'Office 365 Extra File Storage', ourCost: 0.19, customerPrice: 0.24, pricingModel: 'per GB', primaryVendor: 'Office 365', isActive: true },
  { id: '29', category: 'Microsoft Additions', productName: 'Microsoft Project Plan 3', ourCost: 28.80, customerPrice: 36.00, pricingModel: 'per user', primaryVendor: 'Office 365', isActive: true },
  { id: '30', category: 'Microsoft Additions', productName: 'Microsoft Visio Online Plan 2', ourCost: 14.40, customerPrice: 18.00, pricingModel: 'per user', primaryVendor: 'Office 365', isActive: true },
  { id: '31', category: 'Microsoft Additions', productName: 'Microsoft Power BI Pro', ourCost: 9.60, customerPrice: 12.00, pricingModel: 'per user', primaryVendor: 'Office 365', isActive: true },
  { id: '32', category: 'Microsoft Additions', productName: 'Microsoft Power BI Premium', ourCost: 19.20, customerPrice: 24.00, pricingModel: 'per user', primaryVendor: 'Office 365', isActive: true },
  { id: '33', category: 'Microsoft Additions', productName: 'Microsoft Azure Active Directory Premium P1', ourCost: 5.76, customerPrice: 7.20, pricingModel: 'per user', primaryVendor: 'Office 365', isActive: true },
  
  // Other Additions
  { id: '34', category: 'Other Additions', productName: 'Exclaimer Custom Signature for Office 365 - Standard', ourCost: 1.39, customerPrice: 2.79, pricingModel: 'per mailbox', isActive: true },
  { id: '35', category: 'Other Additions', productName: 'Exclaimer Custom Signature for Office 365 - Pro', ourCost: 1.66, customerPrice: 3.29, pricingModel: 'per mailbox', isActive: true },
];

export function PricingCalculator() {
  const [products, setProducts] = useState<PricingProduct[]>(defaultProducts);
  const [calculations, setCalculations] = useState<CalculationItem[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [copyQuantities, setCopyQuantities] = useState<Record<string, number>>({});
  const [showDetailLevel, setShowDetailLevel] = useState(loadDetailLevelPreference());
  const [globalInputs, setGlobalInputs] = useState({
    users: 0,
    mailboxes: 0,
    sites: 0,
    servers: 0,
    devices: 0
  });
  const { toast } = useToast();

  // Load saved data on mount
  useEffect(() => {
    const savedProducts = localStorage.getItem('pricingProducts');
    if (savedProducts) {
      try {
        setProducts(JSON.parse(savedProducts));
      } catch (error) {
        console.error('Error loading saved products:', error);
      }
    }
  }, []);

  const toggleDetailLevel = () => {
    const newDetailLevel = !showDetailLevel;
    setShowDetailLevel(newDetailLevel);
    saveDetailLevelPreference(newDetailLevel);
    toast({
      title: "Display Updated",
      description: `Switched to ${newDetailLevel ? 'detailed' : 'summary'} view`,
    });
  };

  // Save products when they change
  useEffect(() => {
    localStorage.setItem('pricingProducts', JSON.stringify(products));
  }, [products]);

  const handleQuantityChange = (productId: string, quantity: number) => {
    setQuantities(prev => ({
      ...prev,
      [productId]: quantity
    }));

    if (quantity > 0) {
      const product = products.find(p => p.id === productId);
      if (product) {
        const total = quantity * product.customerPrice;
        const existingIndex = calculations.findIndex(c => c.productId === productId);
        
        if (existingIndex >= 0) {
          setCalculations(prev => prev.map((calc, index) => 
            index === existingIndex 
              ? { ...calc, quantity, total }
              : calc
          ));
        } else {
          setCalculations(prev => [...prev, {
            productId,
            product,
            quantity,
            total
          }]);
        }
      }
    } else {
      setCalculations(prev => prev.filter(c => c.productId !== productId));
    }
  };

  const getGroupedProducts = () => {
    const groups = products.reduce((acc, product) => {
      if (!acc[product.category]) {
        acc[product.category] = [];
      }
      acc[product.category].push(product);
      return acc;
    }, {} as Record<string, PricingProduct[]>);

    return groups;
  };

  const getTotals = () => {
    const subtotal = calculations.reduce((sum, calc) => sum + calc.total, 0);
    const ourCostTotal = calculations.reduce((sum, calc) => sum + (calc.quantity * calc.product.ourCost), 0);
    const margin = subtotal - ourCostTotal;
    const marginPercent = subtotal > 0 ? (margin / subtotal) * 100 : 0;

    return { subtotal, ourCostTotal, margin, marginPercent };
  };

  const exportCalculation = () => {
    const { mspItems, microsoftItems } = separateMicrosoftProducts(calculations);
    
    const csvContent = [
      'Category,Product Name,Quantity,Unit Price,Total,Our Cost,Margin',
      ...calculations.map(calc => 
        `\"${calc.product.category}\",\"${calc.product.productName}\",${calc.quantity},${calc.product.customerPrice},${calc.total},${calc.product.ourCost * calc.quantity},${calc.total - (calc.product.ourCost * calc.quantity)}`
      ),
      '',
      'Summary',
      `Total MSP Services,${mspItems.reduce((sum, item) => sum + item.total, 0)}`,
      `Total Microsoft Products,${microsoftItems.reduce((sum, item) => sum + item.total, 0)}`,
      `Grand Total,${getTotals().subtotal}`
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pricing-calculation-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Export Complete",
      description: "Pricing calculation exported to CSV file.",
    });
  };

  const clearCalculation = () => {
    setCalculations([]);
    setQuantities({});
    toast({
      title: "Calculation Cleared",
      description: "All quantities and calculations have been reset.",
    });
  };

  const copyQuantityToPricingModel = (category: string, pricingModel: string, quantity: number) => {
    // Allow for Complete Care, Core Protection Suite, and Microsoft Additions
    if (category !== 'NOAH Complete Care' && category !== 'NOAH Core Protection Suite' && category !== 'Microsoft Additions') {
      return;
    }

    const productsToUpdate = products.filter(p => 
      p.category === category && p.pricingModel === pricingModel && p.isActive
    );

    productsToUpdate.forEach(product => {
      handleQuantityChange(product.id, quantity);
    });

    toast({
      title: "Quantities Copied",
      description: `Applied ${quantity} to all ${pricingModel} products in ${category}`,
    });
  };

  const populateFromGlobalInputs = () => {
    // Reset quantities first
    const newQuantities: Record<string, number> = {};
    
    products.forEach(product => {
      let quantity = 0;
      
      // Skip NOAH Add-ons - leave at 0 for manual input
      if (product.category === 'NOAH Add-ons') {
        quantity = 0;
      }
      // Map pricing models to global inputs
      else if (product.pricingModel.includes('per user')) {
        quantity = globalInputs.users;
      } else if (product.pricingModel.includes('per mailbox')) {
        quantity = globalInputs.mailboxes;
      } else if (product.pricingModel.includes('per site')) {
        quantity = globalInputs.sites;
      } else if (product.pricingModel.includes('per server')) {
        quantity = globalInputs.servers;
      } else if (product.pricingModel.includes('per device')) {
        quantity = globalInputs.devices;
      }
      
      newQuantities[product.id] = quantity;
      
      if (quantity > 0) {
        handleQuantityChange(product.id, quantity);
      }
    });
    
    setQuantities(newQuantities);
    
    toast({
      title: "Quantities Populated",
      description: "All relevant quantities have been populated from global inputs",
    });
  };

  const handleGlobalInputChange = (field: keyof typeof globalInputs, value: number) => {
    setGlobalInputs(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const groupedProducts = getGroupedProducts();
  const totals = getTotals();
  const { mspItems, microsoftItems } = separateMicrosoftProducts(calculations);

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="bg-gradient-to-r from-card to-card/80 border-primary/10 shadow-lg">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-xl flex items-center justify-center shadow-sm">
                <Calculator className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <CardTitle className="text-2xl">Pricing Calculator</CardTitle>
                <CardDescription className="text-base">
                  Calculate pricing based on discovery quantities for NOAH Complete Care and other services
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleDetailLevel}
                className="flex items-center gap-2"
              >
                {showDetailLevel ? <List className="h-4 w-4" /> : <Grid className="h-4 w-4" />}
                {showDetailLevel ? 'Summary' : 'Detail'}
              </Button>
              <Button variant="outline" size="sm" onClick={clearCalculation}>
                Clear All
              </Button>
              <Button 
                variant="default" 
                size="sm" 
                onClick={exportCalculation}
                disabled={calculations.length === 0}
                className="bg-gradient-to-r from-success to-success/90"
              >
                <Download className="h-4 w-4 mr-1" />
                Export
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Quick Discovery Input */}
      <Card className="border-info/20 bg-gradient-to-br from-info/5 to-transparent">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Upload className="h-5 w-5 text-info" />
            Quick Discovery Input
          </CardTitle>
          <CardDescription>
            Enter your discovery quantities to automatically populate all relevant products. NOAH Add-ons remain at zero for manual input.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
            {Object.entries(globalInputs).map(([key, value]) => (
              <div key={key} className="space-y-2">
                <Label htmlFor={key} className="text-sm font-medium capitalize">
                  {key}
                </Label>
                <Input
                  id={key}
                  type="number"
                  min="0"
                  value={value || ''}
                  onChange={(e) => handleGlobalInputChange(key as keyof typeof globalInputs, parseInt(e.target.value) || 0)}
                  className="text-center font-semibold h-11 bg-background/50"
                  placeholder="0"
                />
              </div>
            ))}
          </div>
          <Button 
            onClick={populateFromGlobalInputs} 
            className="w-full h-11 bg-gradient-to-r from-info to-info/90 hover:from-info/90 hover:to-info"
          >
            <Calculator className="h-4 w-4 mr-2" />
            Populate All Quantities
          </Button>
        </CardContent>
      </Card>

      <Tabs defaultValue="calculator" className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-11">
          <TabsTrigger value="calculator" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            Product Calculator
          </TabsTrigger>
          <TabsTrigger value="summary" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            Summary & Export
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="calculator" className="space-y-6 mt-6">
          {Object.entries(groupedProducts).map(([category, categoryProducts]) => {
            const showCopyFeature = category === 'NOAH Complete Care' || category === 'NOAH Core Protection Suite' || category === 'Microsoft Additions';
            const pricingModels = showCopyFeature ? [...new Set(categoryProducts.map(p => p.pricingModel))] : [];
            
            const getCategoryColor = (cat: string) => {
              if (cat.includes('Complete Care')) return 'border-primary/20 bg-gradient-to-br from-primary/5 to-transparent';
              if (cat.includes('Core Protection')) return 'border-success/20 bg-gradient-to-br from-success/5 to-transparent';
              if (cat.includes('Microsoft')) return 'border-info/20 bg-gradient-to-br from-info/5 to-transparent';
              if (cat.includes('Add-ons')) return 'border-warning/20 bg-gradient-to-br from-warning/5 to-transparent';
              return 'border-muted';
            };
            
            return (
              <Card key={category} className={getCategoryColor(category)}>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg flex items-center justify-between">
                    {category}
                    <Badge variant="secondary" className="ml-2">
                      {categoryProducts.length} products
                    </Badge>
                  </CardTitle>
                  {showCopyFeature && pricingModels.length > 0 && (
                    <div className="mt-4 p-4 bg-muted/30 rounded-lg border border-muted">
                      <p className="text-sm font-medium mb-3">Quick Copy by Pricing Model</p>
                      <div className="flex flex-wrap gap-2">
                        {pricingModels.map(model => {
                          const copyKey = `${category}-${model}`;
                          const copyQuantity = copyQuantities[copyKey] || 0;
                          return (
                            <div key={model} className="flex items-center gap-2 bg-background rounded-md p-2 border">
                              <Badge variant="outline" className="text-xs font-medium">{model}</Badge>
                              <Input
                                type="number"
                                min="0"
                                placeholder="0"
                                value={copyQuantity || ''}
                                onChange={(e) => setCopyQuantities(prev => ({
                                  ...prev,
                                  [copyKey]: parseInt(e.target.value) || 0
                                }))}
                                className="w-16 h-8 text-center text-sm"
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => copyQuantity > 0 && copyQuantityToPricingModel(category, model, copyQuantity)}
                                className="h-8 px-2"
                                disabled={copyQuantity <= 0}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="font-semibold">Product Name</TableHead>
                          <TableHead className="font-semibold">Pricing Model</TableHead>
                          <TableHead className="font-semibold text-right">Unit Price</TableHead>
                          <TableHead className="font-semibold text-center">Quantity</TableHead>
                          <TableHead className="font-semibold text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {categoryProducts.map((product) => (
                          <TableRow key={product.id} className="hover:bg-muted/50 transition-colors">
                            <TableCell className="font-medium">{product.productName}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">{product.pricingModel}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-semibold">{formatCurrency(product.customerPrice)}</TableCell>
                            <TableCell className="text-center">
                              <Input
                                type="number"
                                min="0"
                                value={quantities[product.id] || 0}
                                onChange={(e) => handleQuantityChange(product.id, parseInt(e.target.value) || 0)}
                                className="w-20 text-center font-semibold"
                              />
                            </TableCell>
                            <TableCell className="text-right font-bold">
                              {formatCurrency((quantities[product.id] || 0) * product.customerPrice)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="summary" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* MSP Services */}
            <Card>
              <CardHeader>
                <CardTitle>MSP Services</CardTitle>
              </CardHeader>
              <CardContent>
                 <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                     {showDetailLevel ? (
                       mspItems.map((item) => (
                         <TableRow key={item.productId}>
                           <TableCell className="text-sm">{item.product.productName}</TableCell>
                           <TableCell>{item.quantity}</TableCell>
                           <TableCell>{formatCurrency(item.total)}</TableCell>
                         </TableRow>
                       ))
                     ) : (
                       Object.entries(groupItemsByCategory(mspItems.map(item => ({ 
                         ...item.product, 
                         id: item.productId, 
                         name: item.product.productName,
                         quantity: item.quantity, 
                         unitPrice: item.product.customerPrice, 
                         total: item.total 
                       }))))
                         .map(([category, items]) => {
                           const totals = getCategoryTotals(items);
                           return (
                             <TableRow key={category}>
                               <TableCell className="text-sm">
                                 <div>
                                   <div className="font-medium">{category}</div>
                                   <div className="text-xs text-muted-foreground">{totals.itemCount} products</div>
                                 </div>
                               </TableCell>
                               <TableCell>{totals.totalQuantity}</TableCell>
                               <TableCell>{formatCurrency(totals.totalAmount)}</TableCell>
                             </TableRow>
                           );
                         })
                     )}
                    <TableRow className="font-semibold">
                      <TableCell>MSP Subtotal</TableCell>
                      <TableCell></TableCell>
                      <TableCell>{formatCurrency(mspItems.reduce((sum, item) => sum + item.total, 0))}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Microsoft Products */}
            <Card>
              <CardHeader>
                <CardTitle>Microsoft Products</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                     {showDetailLevel ? (
                       microsoftItems.map((item) => (
                         <TableRow key={item.productId}>
                           <TableCell className="text-sm">{item.product.productName}</TableCell>
                           <TableCell>{item.quantity}</TableCell>
                           <TableCell>{formatCurrency(item.total)}</TableCell>
                         </TableRow>
                       ))
                     ) : (
                       Object.entries(groupItemsByCategory(microsoftItems.map(item => ({ 
                         ...item.product, 
                         id: item.productId, 
                         name: item.product.productName,
                         quantity: item.quantity, 
                         unitPrice: item.product.customerPrice, 
                         total: item.total 
                       }))))
                         .map(([category, items]) => {
                           const totals = getCategoryTotals(items);
                           return (
                             <TableRow key={category}>
                               <TableCell className="text-sm">
                                 <div>
                                   <div className="font-medium">{category}</div>
                                   <div className="text-xs text-muted-foreground">{totals.itemCount} products</div>
                                 </div>
                               </TableCell>
                               <TableCell>{totals.totalQuantity}</TableCell>
                               <TableCell>{formatCurrency(totals.totalAmount)}</TableCell>
                             </TableRow>
                           );
                         })
                     )}
                    <TableRow className="font-semibold">
                      <TableCell>Microsoft Subtotal</TableCell>
                      <TableCell></TableCell>
                      <TableCell>{formatCurrency(microsoftItems.reduce((sum, item) => sum + item.total, 0))}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          {/* Totals */}
          <Card>
            <CardHeader>
              <CardTitle>Calculation Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold">{formatCurrency(totals.subtotal)}</div>
                  <p className="text-sm text-muted-foreground">Total Price</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{formatCurrency(totals.ourCostTotal)}</div>
                  <p className="text-sm text-muted-foreground">Our Cost</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{formatCurrency(totals.margin)}</div>
                  <p className="text-sm text-muted-foreground">Gross Margin</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{totals.marginPercent.toFixed(1)}%</div>
                  <p className="text-sm text-muted-foreground">Margin %</p>
                </div>
              </div>

              <div className="flex gap-2 mt-6">
                <Button onClick={exportCalculation} disabled={calculations.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export Calculation
                </Button>
                <Button variant="outline" onClick={clearCalculation} disabled={calculations.length === 0}>
                  Clear All
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
