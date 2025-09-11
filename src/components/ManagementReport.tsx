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
import { BarChart3, Clock, DollarSign, TrendingUp, AlertTriangle, Calendar, Plus, Edit } from 'lucide-react';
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

export function ManagementReport() {
  const [products, setProducts] = useState<Product[]>([]);
  const [timeTracking, setTimeTracking] = useState<TimeTrackingEntry[]>([]);
  const [categoryAnalysis, setCategoryAnalysis] = useState<CategoryAnalysis[]>([]);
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
  }, [products, timeTracking]);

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

  const getTotalSummary = () => {
    return categoryAnalysis.reduce((acc, cat) => ({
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-success/10 to-success/5 border-success/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-success" />
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{formatCurrency(summary.total_revenue)}</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-warning/10 to-warning/5 border-warning/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-warning" />
              Gross Margin
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{formatCurrency(summary.total_margin)}</div>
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
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Net Profit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${summary.net_profit >= 0 ? 'text-success' : 'text-destructive'}`}>
              {formatCurrency(summary.net_profit)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="category-analysis" className="space-y-4">
        <TabsList>
          <TabsTrigger value="category-analysis">Category Analysis</TabsTrigger>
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