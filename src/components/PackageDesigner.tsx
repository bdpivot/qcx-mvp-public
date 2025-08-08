
import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';

interface ClientType { id: string; name: string; }
interface Product { id: string; name: string; }
interface PackageRow { id: string; name: string; description: string | null; client_type_id: string | null; is_active: boolean; }
interface PackageItemRow {
  id: string;
  product_id: string;
  is_required: boolean;
  quantity_multiplier: number;
  fixed_quantity: number | null;
  setup_fee: number | null;
  quantity_source: 'users' | 'servers' | 'sites';
}

export const PackageDesigner: React.FC = () => {
  const { isAdmin } = useAuth();
  const [clientTypes, setClientTypes] = useState<ClientType[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [newPackage, setNewPackage] = useState<{ name: string; description: string; client_type_id: string; is_active: boolean }>({ name: '', description: '', client_type_id: '', is_active: true });
  const [packageItems, setPackageItems] = useState<PackageItemRow[]>([]);
  const [newItem, setNewItem] = useState<Omit<PackageItemRow, 'id'>>({ product_id: '', is_required: true, quantity_multiplier: 1, fixed_quantity: null, setup_fee: null, quantity_source: 'users' });

  // Helper to narrow/normalize quantity_source coming from DB (string) to our union type
  const toQuantitySource = (q: string | null | undefined): PackageItemRow['quantity_source'] => {
    if (q === 'servers' || q === 'sites') return q;
    return 'users';
  };

  // Map raw DB row to our local type with proper narrowing
  const mapDbItemToLocal = (it: any): PackageItemRow => ({
    id: it.id,
    product_id: it.product_id,
    is_required: Boolean(it.is_required),
    quantity_multiplier: Number(it.quantity_multiplier ?? 1),
    fixed_quantity: it.fixed_quantity === null || it.fixed_quantity === undefined ? null : Number(it.fixed_quantity),
    setup_fee: it.setup_fee === null || it.setup_fee === undefined ? null : Number(it.setup_fee),
    quantity_source: toQuantitySource(it.quantity_source),
  });

  useEffect(() => {
    const load = async () => {
      const [ct, prods, pkgs] = await Promise.all([
        supabase.from('client_types').select('id, name').eq('is_active', true),
        supabase.from('products').select('id, name').eq('is_active', true),
        supabase.from('packages').select('id, name, description, client_type_id, is_active')
      ]);
      if (ct.error) toast({ title: 'Error', description: 'Failed to load client types', variant: 'destructive' }); else setClientTypes(ct.data || []);
      if (prods.error) toast({ title: 'Error', description: 'Failed to load products', variant: 'destructive' }); else setProducts(prods.data || []);
      if (pkgs.error) toast({ title: 'Error', description: 'Failed to load packages', variant: 'destructive' }); else setPackages(pkgs.data || []);
    };
    load();
  }, []);

  useEffect(() => {
    const loadItems = async () => {
      if (!selectedPackageId) { setPackageItems([]); return; }
      const { data, error } = await supabase
        .from('package_items')
        .select('id, product_id, is_required, quantity_multiplier, fixed_quantity, setup_fee, quantity_source')
        .eq('package_id', selectedPackageId);
      if (error) toast({ title: 'Error', description: 'Failed to load package items', variant: 'destructive' });
      const typed = (data || []).map(mapDbItemToLocal);
      setPackageItems(typed);
    };
    loadItems();
  }, [selectedPackageId]);

  const selectedPackage = useMemo(() => packages.find(p => p.id === selectedPackageId) || null, [packages, selectedPackageId]);

  const createPackage = async () => {
    if (!newPackage.name || !newPackage.client_type_id) { toast({ title: 'Missing info', description: 'Name and client type are required', variant: 'destructive' }); return; }
    const { data, error } = await supabase
      .from('packages')
      .insert({
        name: newPackage.name,
        description: newPackage.description,
        client_type_id: newPackage.client_type_id,
        is_active: newPackage.is_active,
      })
      .select('id, name, description, client_type_id, is_active')
      .single();
    if (error) { toast({ title: 'Error', description: 'Failed to create package', variant: 'destructive' }); return; }
    setPackages(prev => [data!, ...prev]);
    setNewPackage({ name: '', description: '', client_type_id: '', is_active: true });
    toast({ title: 'Created', description: 'Package created' });
  };

  const addItem = async () => {
    if (!selectedPackageId) { toast({ title: 'Select a package', description: 'Choose a package first', variant: 'destructive' }); return; }
    if (!newItem.product_id) { toast({ title: 'Product required', description: 'Select a product', variant: 'destructive' }); return; }
    const { data, error } = await supabase
      .from('package_items')
      .insert({
        package_id: selectedPackageId,
        product_id: newItem.product_id,
        is_required: newItem.is_required,
        quantity_multiplier: newItem.quantity_multiplier,
        fixed_quantity: newItem.fixed_quantity,
        setup_fee: newItem.setup_fee,
        quantity_source: newItem.quantity_source,
      })
      .select('id, product_id, is_required, quantity_multiplier, fixed_quantity, setup_fee, quantity_source')
      .single();
    if (error) { toast({ title: 'Error', description: 'Failed to add item', variant: 'destructive' }); return; }
    const typed = data ? mapDbItemToLocal(data) : null;
    if (typed) setPackageItems(prev => [typed, ...prev]);
    setNewItem({ product_id: '', is_required: true, quantity_multiplier: 1, fixed_quantity: null, setup_fee: null, quantity_source: 'users' });
    toast({ title: 'Added', description: 'Item added to package' });
  };

  const removeItem = async (id: string) => {
    const { error } = await supabase.from('package_items').delete().eq('id', id);
    if (error) { toast({ title: 'Error', description: 'Failed to remove item', variant: 'destructive' }); return; }
    setPackageItems(prev => prev.filter(i => i.id !== id));
    toast({ title: 'Removed', description: 'Item removed' });
  };

  if (!isAdmin) {
    return (
      <div className="p-4">
        <Card>
          <CardHeader><CardTitle>Admin access required</CardTitle></CardHeader>
          <CardContent>Only admins can design packages.</CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Create Package</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Name</Label>
              <Input value={newPackage.name} onChange={(e) => setNewPackage(p => ({ ...p, name: e.target.value }))} placeholder="e.g., Fully Managed" />
            </div>
            <div>
              <Label>Client Type</Label>
              <Select value={newPackage.client_type_id} onValueChange={(v) => setNewPackage(p => ({ ...p, client_type_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select client type" /></SelectTrigger>
                <SelectContent>
                  {clientTypes.map(ct => (<SelectItem key={ct.id} value={ct.id}>{ct.name}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Checkbox id="pkg-active" checked={newPackage.is_active} onCheckedChange={(v) => setNewPackage(p => ({ ...p, is_active: Boolean(v) }))} />
              <Label htmlFor="pkg-active">Active</Label>
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Input value={newPackage.description} onChange={(e) => setNewPackage(p => ({ ...p, description: e.target.value }))} placeholder="Optional" />
          </div>
          <Button onClick={createPackage}>Create Package</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manage Package Items</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Choose Package</Label>
            <Select value={selectedPackageId} onValueChange={setSelectedPackageId}>
              <SelectTrigger><SelectValue placeholder="Select a package" /></SelectTrigger>
              <SelectContent>
                {packages.map(p => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedPackage && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">{selectedPackage.description || 'No description'}</div>
              <Separator />
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                <div>
                  <Label>Product</Label>
                  <Select value={newItem.product_id} onValueChange={(v) => setNewItem(i => ({ ...i, product_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                    <SelectContent>
                      {products.map(p => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Quantity Source</Label>
                  <Select value={newItem.quantity_source} onValueChange={(v) => setNewItem(i => ({ ...i, quantity_source: (v as PackageItemRow['quantity_source']) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="users">Users</SelectItem>
                      <SelectItem value="servers">Servers</SelectItem>
                      <SelectItem value="sites">Sites</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Multiplier</Label>
                  <Input type="number" value={newItem.quantity_multiplier} onChange={(e) => setNewItem(i => ({ ...i, quantity_multiplier: Number(e.target.value || 1) }))} />
                </div>
                <div>
                  <Label>Fixed Qty (optional)</Label>
                  <Input type="number" value={newItem.fixed_quantity ?? ''} onChange={(e) => setNewItem(i => ({ ...i, fixed_quantity: e.target.value === '' ? null : Number(e.target.value) }))} />
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox id="req" checked={newItem.is_required} onCheckedChange={(v) => setNewItem(i => ({ ...i, is_required: Boolean(v) }))} />
                  <Label htmlFor="req">Required</Label>
                </div>
                <div>
                  <Label>Setup Fee (optional)</Label>
                  <Input type="number" value={newItem.setup_fee ?? ''} onChange={(e) => setNewItem(i => ({ ...i, setup_fee: e.target.value === '' ? null : Number(e.target.value) }))} />
                </div>
                <div className="md:col-span-5">
                  <Button onClick={addItem}>Add Item</Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {packageItems.map((it) => (
                  <Card key={it.id} className="flex items-center justify-between p-4">
                    <div className="space-y-1 text-sm">
                      <div><strong>Product:</strong> {products.find(p => p.id === it.product_id)?.name || it.product_id}</div>
                      <div><strong>Required:</strong> {it.is_required ? 'Yes' : 'No'}</div>
                      <div><strong>Qty:</strong> {it.fixed_quantity ?? `${it.quantity_multiplier} x ${it.quantity_source}`}</div>
                      {it.setup_fee ? <div><strong>Setup Fee:</strong> {it.setup_fee}</div> : null}
                    </div>
                    <Button variant="outline" onClick={() => removeItem(it.id)}>Remove</Button>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PackageDesigner;
