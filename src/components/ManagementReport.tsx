import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/formatters';
import { BarChart3, Clock, DollarSign, TrendingUp, AlertTriangle, Calendar, Plus, Edit, FileText, Users, Target, LineChart } from 'lucide-react';
import { format, startOfMonth, subMonths } from 'date-fns';

interface Product {
  id: string;
  name: string;
  unit_cost: number;
  unit_price: number;
  margin_percent: number;
  is_managed: boolean;
  provider: string;
  microsoft_name: string;
  category_name?: string;
}

interface TimeTrackingEntry {
  id: string;
  product_id: string;
  product_name: string;
  month_year: string;
  hours_spent: number;
  labor_cost_per_hour: number;
  total_labor_cost: number;
  notes: string;
}

interface CategoryAnalysis {
  category: string;
  product_count: number;
  total_revenue: number;
  total_cost: number;
  total_margin: number;
  avg_margin_percent: number;
  total_hours: number;
  total_labor_cost: number;
  net_profit: number;
}

interface Quote {
  id: string;
  quote_number: string;
  company_name_masked: string;
  contact_name_masked: string;
  total_amount: number;
  status: string;
  created_at: string;
  quote_data: any;
  rep_id: string;
  approval_required: boolean;
  approval_status: string;
}

interface QuoteMarginAnalysis {
  quote_id: string;
  quote_number: string;
  company_name: string;
  total_revenue: number;
  total_cost: number;
  gross_margin: number;
  gross_margin_percent: number;
  estimated_hours: number;
  labor_cost: number;
  net_margin: number;
  net_margin_percent: number;
  created_at: string;
  rep_id: string;
  status: string;
}

interface RepPerformance {
  rep_id: string;
  rep_name: string;
  quote_count: number;
  total_revenue: number;
  avg_margin_percent: number;
  total_net_profit: number;
}

export function ManagementReport() {
  const [products, setProducts] = useState<Product[]>([]);
  const [timeTracking, setTimeTracking] = useState<TimeTrackingEntry[]>([]);
  const [categoryAnalysis, setCategoryAnalysis] = useState<CategoryAnalysis[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [quoteAnalysis, setQuoteAnalysis] = useState<QuoteMarginAnalysis[]>([]);
  const [repPerformance, setRepPerformance] = useState<RepPerformance[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimeTrackingEntry | null>(null);
  const { toast } = useToast();

  // Time tracking form state
  const [timeForm, setTimeForm] = useState({
    product_id: '',
    hours_spent: 0,
    labor_cost_per_hour: 75,
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, [selectedMonth]);

  const fetchData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchProducts(),
        fetchTimeTracking(),
        fetchQuotes(),
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error",
        description: "Failed to load management report data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    const { data, error } = await supabase
      .from('products')
      .select(`
        id,
        name,
        unit_cost,
        unit_price,
        margin_percent,
        is_managed,
        provider,
        microsoft_name,
        product_categories(name)
      `)
      .eq('is_active', true);

    if (error) throw error;

    const formattedProducts = data?.map(p => ({
      ...p,
      category_name: p.product_categories?.name || 'Uncategorized'
    })) || [];

    setProducts(formattedProducts);
  };

  const fetchTimeTracking = async () => {
    const { data, error } = await supabase
      .from('service_time_tracking')
      .select(`
        id,
        product_id,
        month_year,
        hours_spent,
        labor_cost_per_hour,
        total_labor_cost,
        notes,
        products(name)
      `)
      .eq('month_year', selectedMonth);

    if (error) throw error;

    const formattedTracking = data?.map(t => ({
      ...t,
      product_name: t.products?.name || 'Unknown Product',
      month_year: t.month_year
    })) || [];

    setTimeTracking(formattedTracking);
  };

  const fetchQuotes = async () => {
    const { data, error } = await supabase.rpc('get_quotes_list');
    if (error) throw error;
    setQuotes(data || []);
  };

  const calculateCategoryAnalysis = () => {
    const categories = new Map<string, CategoryAnalysis>();

    products.forEach(product => {
      const category = getCategoryName(product);
      const timeEntry = timeTracking.find(t => t.product_id === product.id);
      
      if (!categories.has(category)) {
        categories.set(category, {
          category,
          product_count: 0,
          total_revenue: 0,
          total_cost: 0,
          total_margin: 0,
          avg_margin_percent: 0,
          total_hours: 0,
          total_labor_cost: 0,
          net_profit: 0
        });
      }

      const cat = categories.get(category)!;
      cat.product_count++;
      
      // Calculate based on unit pricing (simplified for demonstration)
      const revenue = Number(product.unit_price) || 0;
      const cost = Number(product.unit_cost) || 0;
      
      cat.total_revenue += revenue;
      cat.total_cost += cost;
      cat.total_margin += revenue - cost;
      
      if (timeEntry) {
        cat.total_hours += Number(timeEntry.hours_spent);
        cat.total_labor_cost += Number(timeEntry.total_labor_cost);
      }
      
      cat.net_profit = cat.total_margin - cat.total_labor_cost;
      cat.avg_margin_percent = cat.total_revenue > 0 ? (cat.total_margin / cat.total_revenue) * 100 : 0;
    });

    setCategoryAnalysis(Array.from(categories.values()));
  };

  useEffect(() => {
    if (products.length > 0) {
      calculateCategoryAnalysis();
    }
    if (quotes.length > 0) {
      calculateQuoteAnalysis();
      calculateRepPerformance();
    }
  }, [products, timeTracking, quotes]);

  const getCategoryName = (product: Product): string => {
    if (product.microsoft_name || product.provider === 'Microsoft') {
      return 'Microsoft Products';
    } else if (product.provider && product.provider !== 'Microsoft') {
      return 'Third-Party Services';
    } else if (product.name.includes('NOAH')) {
      return 'NOAH Products';
    } else if (product.is_managed) {
      return 'Managed Services';
    }
    return product.category_name || 'Other';
  };

  const handleTimeSubmit = async () => {
    try {
      const timeData = {
        product_id: timeForm.product_id,
        month_year: selectedMonth,
        hours_spent: timeForm.hours_spent,
        labor_cost_per_hour: timeForm.labor_cost_per_hour,
        notes: timeForm.notes
      };

      if (editingEntry) {
        const { error } = await supabase
          .from('service_time_tracking')
          .update(timeData)
          .eq('id', editingEntry.id);

        if (error) throw error;
        
        toast({
          title: "Success",
          description: "Time tracking entry updated successfully"
        });
      } else {
        const { error } = await supabase
          .from('service_time_tracking')
          .insert([timeData]);

        if (error) throw error;
        
        toast({
          title: "Success",
          description: "Time tracking entry added successfully"
        });
      }

      setDialogOpen(false);
      setEditingEntry(null);
      setTimeForm({ product_id: '', hours_spent: 0, labor_cost_per_hour: 75, notes: '' });
      fetchTimeTracking();
    } catch (error) {
      console.error('Error saving time tracking:', error);
      toast({
        title: "Error",
        description: "Failed to save time tracking entry",
        variant: "destructive"
      });
    }
  };

  const openEditDialog = (entry: TimeTrackingEntry) => {
    setEditingEntry(entry);
    setTimeForm({
      product_id: entry.product_id,
      hours_spent: entry.hours_spent,
      labor_cost_per_hour: entry.labor_cost_per_hour,
      notes: entry.notes
    });
    setDialogOpen(true);
  };

  const calculateQuoteAnalysis = () => {
    const analysis = quotes.map(quote => {
      const quoteData = quote.quote_data;
      let totalCost = 0;
      let estimatedHours = 0;

      // Calculate costs from quote items
      if (quoteData?.items) {
        quoteData.items.forEach((item: any) => {
          const product = products.find(p => p.id === item.productId);
          if (product) {
            totalCost += (Number(product.unit_cost) || 0) * (item.quantity || 1);
            // Estimate hours for managed services
            if (product.is_managed) {
              estimatedHours += (item.quantity || 1) * 2; // 2 hours per managed service unit
            }
          }
        });
      }

      const grossMargin = quote.total_amount - totalCost;
      const grossMarginPercent = quote.total_amount > 0 ? (grossMargin / quote.total_amount) * 100 : 0;
      const laborCost = estimatedHours * 75; // $75/hour average
      const netMargin = grossMargin - laborCost;
      const netMarginPercent = quote.total_amount > 0 ? (netMargin / quote.total_amount) * 100 : 0;

      return {
        quote_id: quote.id,
        quote_number: quote.quote_number,
        company_name: quote.company_name_masked,
        total_revenue: quote.total_amount,
        total_cost: totalCost,
        gross_margin: grossMargin,
        gross_margin_percent: grossMarginPercent,
        estimated_hours: estimatedHours,
        labor_cost: laborCost,
        net_margin: netMargin,
        net_margin_percent: netMarginPercent,
        created_at: quote.created_at,
        rep_id: quote.rep_id,
        status: quote.status
      };
    });

    setQuoteAnalysis(analysis);
  };

  const calculateRepPerformance = () => {
    const repMap = new Map<string, RepPerformance>();

    quoteAnalysis.forEach(quote => {
      if (!repMap.has(quote.rep_id)) {
        repMap.set(quote.rep_id, {
          rep_id: quote.rep_id,
          rep_name: `Rep ${quote.rep_id.slice(0, 8)}`, // Shortened for privacy
          quote_count: 0,
          total_revenue: 0,
          avg_margin_percent: 0,
          total_net_profit: 0
        });
      }

      const rep = repMap.get(quote.rep_id)!;
      rep.quote_count++;
      rep.total_revenue += quote.total_revenue;
      rep.total_net_profit += quote.net_margin;
    });

    // Calculate average margins
    repMap.forEach(rep => {
      const repQuotes = quoteAnalysis.filter(q => q.rep_id === rep.rep_id);
      rep.avg_margin_percent = repQuotes.length > 0 
        ? repQuotes.reduce((sum, q) => sum + q.net_margin_percent, 0) / repQuotes.length
        : 0;
    });

    setRepPerformance(Array.from(repMap.values()));
  };

  const getTotalSummary = () => {
    const categorySummary = categoryAnalysis.reduce((acc, cat) => ({
      total_revenue: acc.total_revenue + cat.total_revenue,
      total_cost: acc.total_cost + cat.total_cost,
      total_margin: acc.total_margin + cat.total_margin,
      total_hours: acc.total_hours + cat.total_hours,
      total_labor_cost: acc.total_labor_cost + cat.total_labor_cost,
      net_profit: acc.net_profit + cat.net_profit
    }), {
      total_revenue: 0,
      total_cost: 0,
      total_margin: 0,
      total_hours: 0,
      total_labor_cost: 0,
      net_profit: 0
    });

    // Include quote revenue in summary
    const quoteRevenue = quoteAnalysis.reduce((sum, q) => sum + q.total_revenue, 0);
    const quoteNetProfit = quoteAnalysis.reduce((sum, q) => sum + q.net_margin, 0);

    return {
      ...categorySummary,
      quote_revenue: quoteRevenue,
      quote_net_profit: quoteNetProfit,
      total_combined_revenue: categorySummary.total_revenue + quoteRevenue,
      total_combined_profit: categorySummary.net_profit + quoteNetProfit
    };
  };

  const summary = getTotalSummary();

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <Card className="bg-gradient-to-r from-card to-card/80 border-primary/10 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-xl flex items-center justify-center">
                <BarChart3 className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <CardTitle className="text-2xl">Management Report</CardTitle>
                <CardDescription className="text-base">
                  Cost analysis, margin tracking, and service delivery insights
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="month-select">Month:</Label>
                <Input
                  id="month-select"
                  type="month"
                  value={selectedMonth.slice(0, 7)}
                  onChange={(e) => setSelectedMonth(e.target.value + '-01')}
                  className="w-40"
                />
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="bg-gradient-to-br from-success/10 to-success/5 border-success/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-success" />
              Quote Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{formatCurrency(summary.quote_revenue || 0)}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {quoteAnalysis.length} quotes analyzed
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-warning/10 to-warning/5 border-warning/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-warning" />
              Avg Quote Margin
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">
              {quoteAnalysis.length > 0 
                ? (quoteAnalysis.reduce((sum, q) => sum + q.net_margin_percent, 0) / quoteAnalysis.length).toFixed(1)
                : '0.0'
              }%
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              Net margin percentage
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-info/10 to-info/5 border-info/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4 text-info" />
              Service Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-info">{summary.total_hours.toFixed(1)}h</div>
            <div className="text-xs text-muted-foreground mt-1">
              Tracked delivery time
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Quote Net Profit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${(summary.quote_net_profit || 0) >= 0 ? 'text-success' : 'text-destructive'}`}>
              {formatCurrency(summary.quote_net_profit || 0)}
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              After labor costs
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-accent/10 to-accent/5 border-accent/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-accent" />
              Total Profit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${(summary.total_combined_profit || 0) >= 0 ? 'text-success' : 'text-destructive'}`}>
              {formatCurrency(summary.total_combined_profit || 0)}
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              Combined analysis
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="category-analysis" className="space-y-4">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="category-analysis">Category Analysis</TabsTrigger>
          <TabsTrigger value="quote-analysis">Quote Analysis</TabsTrigger>
          <TabsTrigger value="rep-performance">Rep Performance</TabsTrigger>
          <TabsTrigger value="margin-trends">Margin Trends</TabsTrigger>
          <TabsTrigger value="time-tracking">Time Tracking</TabsTrigger>
          <TabsTrigger value="profitability">Profitability</TabsTrigger>
        </TabsList>

        <TabsContent value="category-analysis">
          <Card>
            <CardHeader>
              <CardTitle>Category Performance Analysis</CardTitle>
              <CardDescription>
                Revenue, costs, and margins by product category
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Products</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Margin</TableHead>
                    <TableHead className="text-right">Margin %</TableHead>
                    <TableHead className="text-right">Service Hours</TableHead>
                    <TableHead className="text-right">Labor Cost</TableHead>
                    <TableHead className="text-right">Net Profit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categoryAnalysis.map((category) => (
                    <TableRow key={category.category}>
                      <TableCell className="font-medium">{category.category}</TableCell>
                      <TableCell className="text-right">{category.product_count}</TableCell>
                      <TableCell className="text-right">{formatCurrency(category.total_revenue)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(category.total_cost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(category.total_margin)}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={category.avg_margin_percent > 30 ? "default" : "secondary"}>
                          {category.avg_margin_percent.toFixed(1)}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{category.total_hours.toFixed(1)}h</TableCell>
                      <TableCell className="text-right">{formatCurrency(category.total_labor_cost)}</TableCell>
                      <TableCell className="text-right">
                        <span className={category.net_profit >= 0 ? 'text-success' : 'text-destructive'}>
                          {formatCurrency(category.net_profit)}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="time-tracking">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Service Time Tracking</CardTitle>
                  <CardDescription>
                    Track time spent on managed services for {format(new Date(selectedMonth), 'MMMM yyyy')}
                  </CardDescription>
                </div>
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={() => {
                      setEditingEntry(null);
                      setTimeForm({ product_id: '', hours_spent: 0, labor_cost_per_hour: 75, notes: '' });
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Time Entry
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>
                        {editingEntry ? 'Edit Time Entry' : 'Add Time Entry'}
                      </DialogTitle>
                      <DialogDescription>
                        Track time spent on managed services for cost analysis
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="product">Product/Service</Label>
                        <Select
                          value={timeForm.product_id}
                          onValueChange={(value) => setTimeForm({ ...timeForm, product_id: value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select a product" />
                          </SelectTrigger>
                          <SelectContent>
                            {products.filter(p => p.is_managed).map(product => (
                              <SelectItem key={product.id} value={product.id}>
                                {product.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="hours">Hours Spent</Label>
                        <Input
                          id="hours"
                          type="number"
                          step="0.25"
                          value={timeForm.hours_spent}
                          onChange={(e) => setTimeForm({ ...timeForm, hours_spent: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="rate">Labor Cost per Hour</Label>
                        <Input
                          id="rate"
                          type="number"
                          step="0.01"
                          value={timeForm.labor_cost_per_hour}
                          onChange={(e) => setTimeForm({ ...timeForm, labor_cost_per_hour: parseFloat(e.target.value) || 75 })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="notes">Notes</Label>
                        <Textarea
                          id="notes"
                          value={timeForm.notes}
                          onChange={(e) => setTimeForm({ ...timeForm, notes: e.target.value })}
                          placeholder="Description of work performed..."
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleTimeSubmit}>
                        {editingEntry ? 'Update' : 'Add'} Entry
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product/Service</TableHead>
                    <TableHead className="text-right">Hours</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead className="text-right">Total Cost</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {timeTracking.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No time entries for this month. Add entries to track service delivery costs.
                      </TableCell>
                    </TableRow>
                  ) : (
                    timeTracking.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-medium">{entry.product_name}</TableCell>
                        <TableCell className="text-right">{entry.hours_spent}h</TableCell>
                        <TableCell className="text-right">{formatCurrency(entry.labor_cost_per_hour)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(entry.total_labor_cost)}</TableCell>
                        <TableCell className="max-w-xs truncate">{entry.notes}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(entry)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quote-analysis">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Quote Margin Analysis
              </CardTitle>
              <CardDescription>
                Individual quote profitability and margin breakdown
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quote #</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Gross Margin</TableHead>
                    <TableHead className="text-right">Est. Hours</TableHead>
                    <TableHead className="text-right">Labor Cost</TableHead>
                    <TableHead className="text-right">Net Margin</TableHead>
                    <TableHead className="text-right">Net %</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quoteAnalysis.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                        No quotes found for analysis
                      </TableCell>
                    </TableRow>
                  ) : (
                    quoteAnalysis.map((quote) => (
                      <TableRow key={quote.quote_id}>
                        <TableCell className="font-medium">{quote.quote_number}</TableCell>
                        <TableCell>{quote.company_name}</TableCell>
                        <TableCell className="text-right">{formatCurrency(quote.total_revenue)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(quote.total_cost)}</TableCell>
                        <TableCell className="text-right">
                          <div className="text-right">
                            <div>{formatCurrency(quote.gross_margin)}</div>
                            <div className="text-xs text-muted-foreground">
                              {quote.gross_margin_percent.toFixed(1)}%
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{quote.estimated_hours.toFixed(1)}h</TableCell>
                        <TableCell className="text-right">{formatCurrency(quote.labor_cost)}</TableCell>
                        <TableCell className="text-right">
                          <span className={quote.net_margin >= 0 ? 'text-success' : 'text-destructive'}>
                            {formatCurrency(quote.net_margin)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={quote.net_margin_percent > 20 ? "default" : quote.net_margin_percent > 10 ? "secondary" : "destructive"}>
                            {quote.net_margin_percent.toFixed(1)}%
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={quote.status === 'signed' ? 'default' : 'secondary'}>
                            {quote.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rep-performance">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Rep Performance Analysis
              </CardTitle>
              <CardDescription>
                Sales representative performance by margin and revenue
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rep ID</TableHead>
                    <TableHead className="text-right">Quotes</TableHead>
                    <TableHead className="text-right">Total Revenue</TableHead>
                    <TableHead className="text-right">Avg Revenue/Quote</TableHead>
                    <TableHead className="text-right">Avg Net Margin %</TableHead>
                    <TableHead className="text-right">Total Net Profit</TableHead>
                    <TableHead className="text-right">Performance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {repPerformance.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No rep performance data available
                      </TableCell>
                    </TableRow>
                  ) : (
                    repPerformance
                      .sort((a, b) => b.total_net_profit - a.total_net_profit)
                      .map((rep) => (
                        <TableRow key={rep.rep_id}>
                          <TableCell className="font-medium">{rep.rep_name}</TableCell>
                          <TableCell className="text-right">{rep.quote_count}</TableCell>
                          <TableCell className="text-right">{formatCurrency(rep.total_revenue)}</TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(rep.quote_count > 0 ? rep.total_revenue / rep.quote_count : 0)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={rep.avg_margin_percent > 20 ? "default" : rep.avg_margin_percent > 10 ? "secondary" : "destructive"}>
                              {rep.avg_margin_percent.toFixed(1)}%
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <span className={rep.total_net_profit >= 0 ? 'text-success' : 'text-destructive'}>
                              {formatCurrency(rep.total_net_profit)}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={
                              rep.avg_margin_percent > 20 && rep.total_net_profit > 50000 ? "default" :
                              rep.avg_margin_percent > 15 && rep.total_net_profit > 25000 ? "secondary" : "outline"
                            }>
                              {rep.avg_margin_percent > 20 && rep.total_net_profit > 50000 ? "Excellent" :
                               rep.avg_margin_percent > 15 && rep.total_net_profit > 25000 ? "Good" : "Needs Improvement"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="margin-trends">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LineChart className="h-5 w-5" />
                Margin Trends & Insights
              </CardTitle>
              <CardDescription>
                Margin performance trends and actionable insights
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Summary Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">Avg Quote Margin</p>
                          <p className="text-2xl font-bold text-primary">
                            {quoteAnalysis.length > 0 
                              ? (quoteAnalysis.reduce((sum, q) => sum + q.net_margin_percent, 0) / quoteAnalysis.length).toFixed(1)
                              : '0.0'
                            }%
                          </p>
                        </div>
                        <Target className="h-8 w-8 text-primary/60" />
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card className="bg-gradient-to-br from-success/10 to-success/5 border-success/20">
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">High Margin Quotes</p>
                          <p className="text-2xl font-bold text-success">
                            {quoteAnalysis.filter(q => q.net_margin_percent > 20).length}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {quoteAnalysis.length > 0 
                              ? ((quoteAnalysis.filter(q => q.net_margin_percent > 20).length / quoteAnalysis.length) * 100).toFixed(1)
                              : '0'
                            }% of total
                          </p>
                        </div>
                        <TrendingUp className="h-8 w-8 text-success/60" />
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card className="bg-gradient-to-br from-warning/10 to-warning/5 border-warning/20">
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">Low Margin Alerts</p>
                          <p className="text-2xl font-bold text-warning">
                            {quoteAnalysis.filter(q => q.net_margin_percent < 10).length}
                          </p>
                          <p className="text-xs text-muted-foreground">Need attention</p>
                        </div>
                        <AlertTriangle className="h-8 w-8 text-warning/60" />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Insights and Recommendations */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Actionable Insights</h3>
                  
                  {quoteAnalysis.filter(q => q.net_margin_percent < 10).length > 0 && (
                    <div className="p-4 bg-warning/10 border border-warning/20 rounded-lg">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="h-5 w-5 text-warning mt-0.5" />
                        <div>
                          <h4 className="font-medium text-warning-foreground">Low Margin Quotes Detected</h4>
                          <p className="text-sm text-warning-foreground/80 mt-1">
                            {quoteAnalysis.filter(q => q.net_margin_percent < 10).length} quotes have margins below 10%. 
                            Consider reviewing pricing strategy or service delivery efficiency.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {repPerformance.some(r => r.avg_margin_percent < 15) && (
                    <div className="p-4 bg-info/10 border border-info/20 rounded-lg">
                      <div className="flex items-start gap-3">
                        <Users className="h-5 w-5 text-info mt-0.5" />
                        <div>
                          <h4 className="font-medium text-info-foreground">Rep Training Opportunity</h4>
                          <p className="text-sm text-info-foreground/80 mt-1">
                            Some reps have average margins below 15%. Consider additional training on value-based selling 
                            and margin optimization strategies.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {quoteAnalysis.some(q => q.estimated_hours > 40) && (
                    <div className="p-4 bg-primary/10 border border-primary/20 rounded-lg">
                      <div className="flex items-start gap-3">
                        <Clock className="h-5 w-5 text-primary mt-0.5" />
                        <div>
                          <h4 className="font-medium">Service Delivery Optimization</h4>
                          <p className="text-sm text-muted-foreground mt-1">
                            Large quotes with high service requirements detected. Consider bundling services 
                            or implementing automation to improve efficiency.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profitability">
          <Card>
            <CardHeader>
              <CardTitle>Profitability Analysis</CardTitle>
              <CardDescription>
                True profitability after accounting for service delivery costs
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {categoryAnalysis.map((category) => (
                  <div key={category.category} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold">{category.category}</h3>
                      <Badge variant={category.net_profit >= 0 ? "default" : "destructive"}>
                        {category.net_profit >= 0 ? 'Profitable' : 'Loss'}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <div className="text-muted-foreground">Gross Margin</div>
                        <div className="font-semibold">{formatCurrency(category.total_margin)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Service Hours</div>
                        <div className="font-semibold">{category.total_hours.toFixed(1)}h</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Labor Cost</div>
                        <div className="font-semibold">{formatCurrency(category.total_labor_cost)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Net Profit</div>
                        <div className={`font-semibold ${category.net_profit >= 0 ? 'text-success' : 'text-destructive'}`}>
                          {formatCurrency(category.net_profit)}
                        </div>
                      </div>
                    </div>
                    {category.total_hours > 0 && category.net_profit < 0 && (
                      <div className="mt-3 p-3 bg-warning/10 border border-warning/20 rounded flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-warning" />
                        <span className="text-sm text-warning-foreground">
                          Service delivery costs exceed gross margin. Consider adjusting pricing or optimizing service delivery.
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}