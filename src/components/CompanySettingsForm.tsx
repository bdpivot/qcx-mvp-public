import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Building, Upload, User, Mail, Phone, MapPin, Palette, DollarSign, Clock, Globe, FileText, Settings } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Switch } from "./ui/switch";
import { Separator } from "./ui/separator";
import { sanitizeInput, validateEmail } from "@/lib/security";

interface CompanySettings {
  id?: string;
  company_name: string;
  company_logo_url?: string;
  rep_name: string;
  rep_title: string;
  physical_address: string;
  general_email: string;
  phone_number: string;
  tax_rate?: number;
  primary_color?: string;
  secondary_color?: string;
  letter_head_text?: string;
  default_payment_terms?: string;
  signature_required?: boolean;
  footer_text?: string;
  business_hours?: string;
  website_url?: string;
  social_media_links?: any;
  default_contract_terms?: string;
}

export function CompanySettingsForm() {
  const [settings, setSettings] = useState<CompanySettings>({
    company_name: 'IT Services Company',
    rep_name: 'Sales Representative',
    rep_title: 'Account Manager',
    physical_address: '123 Business St, City, State 12345',
    general_email: 'info@company.com',
    phone_number: '(555) 123-4567',
    tax_rate: 0.0875,
    primary_color: '#1e40af',
    secondary_color: '#64748b',
    letter_head_text: 'Professional IT Services',
    default_payment_terms: 'Net 30',
    signature_required: true,
    footer_text: 'Thank you for your business',
    business_hours: 'Monday - Friday: 9:00 AM - 6:00 PM',
    website_url: 'www.company.com',
    social_media_links: {},
    default_contract_terms: 'Standard terms and conditions apply'
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('company_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      
      if (data) {
        setSettings(data);
      }
    } catch (error) {
      console.error('Error loading company settings:', error);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      // Validate and sanitize input data
      const sanitizedSettings = {
        ...settings,
        company_name: sanitizeInput(settings.company_name),
        rep_name: sanitizeInput(settings.rep_name),
        rep_title: sanitizeInput(settings.rep_title),
        physical_address: sanitizeInput(settings.physical_address),
        phone_number: sanitizeInput(settings.phone_number),
        general_email: sanitizeInput(settings.general_email),
        company_logo_url: settings.company_logo_url ? sanitizeInput(settings.company_logo_url) : undefined,
      };

      // Validate email format
      if (!validateEmail(sanitizedSettings.general_email)) {
        toast({
          title: "Invalid Email",
          description: "Please enter a valid email address.",
          variant: "destructive",
        });
        return;
      }

      // Validate required fields
      if (!sanitizedSettings.company_name.trim() || !sanitizedSettings.rep_name.trim()) {
        toast({
          title: "Required Fields Missing",
          description: "Company name and representative name are required.",
          variant: "destructive",
        });
        return;
      }

      if (settings.id) {
        const { error } = await supabase
          .from('company_settings')
          .update(sanitizedSettings)
          .eq('id', settings.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('company_settings')
          .insert([sanitizedSettings]);
        
        if (error) throw error;
      }

      toast({
        title: "Settings Saved",
        description: "Company settings have been updated successfully.",
      });
      
      await loadSettings();
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to save settings: " + (error.message || "Unknown error"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.includes('png') && !file.type.includes('jpg') && !file.type.includes('jpeg')) {
      toast({
        title: "Invalid File Type",
        description: "Please upload a PNG, JPG, or JPEG file.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      // Create a data URL for the image to display/use immediately
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        setSettings({
          ...settings,
          company_logo_url: dataUrl
        });
        
        toast({
          title: "Logo Uploaded",
          description: "Company logo has been uploaded successfully.",
        });
      };
      reader.readAsDataURL(file);
    } catch (error) {
      toast({
        title: "Upload Error",
        description: "Failed to upload logo.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building className="h-5 w-5" />
          Company Settings
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="company" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="company">Company</TabsTrigger>
            <TabsTrigger value="branding">Branding</TabsTrigger>
            <TabsTrigger value="financial">Financial</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="integrations">Integrations</TabsTrigger>
          </TabsList>

          <TabsContent value="company" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="company_name">Company Name</Label>
                <Input
                  id="company_name"
                  value={settings.company_name}
                  onChange={(e) => setSettings({ ...settings, company_name: e.target.value })}
                  className="mt-2"
                />
              </div>
              
              <div>
                <Label htmlFor="website_url" className="flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Website URL
                </Label>
                <Input
                  id="website_url"
                  value={settings.website_url || ''}
                  onChange={(e) => setSettings({ ...settings, website_url: e.target.value })}
                  className="mt-2"
                  placeholder="www.company.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="rep_name" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Representative Name
                </Label>
                <Input
                  id="rep_name"
                  value={settings.rep_name}
                  onChange={(e) => setSettings({ ...settings, rep_name: e.target.value })}
                  className="mt-2"
                />
              </div>
              
              <div>
                <Label htmlFor="rep_title">Representative Title</Label>
                <Input
                  id="rep_title"
                  value={settings.rep_title}
                  onChange={(e) => setSettings({ ...settings, rep_title: e.target.value })}
                  className="mt-2"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="physical_address" className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Physical Address
              </Label>
              <Textarea
                id="physical_address"
                value={settings.physical_address}
                onChange={(e) => setSettings({ ...settings, physical_address: e.target.value })}
                rows={3}
                className="mt-2"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="general_email" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  General Email
                </Label>
                <Input
                  id="general_email"
                  type="email"
                  value={settings.general_email}
                  onChange={(e) => setSettings({ ...settings, general_email: e.target.value })}
                  className="mt-2"
                />
              </div>
              
              <div>
                <Label htmlFor="phone_number" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Phone Number
                </Label>
                <Input
                  id="phone_number"
                  value={settings.phone_number}
                  onChange={(e) => setSettings({ ...settings, phone_number: e.target.value })}
                  className="mt-2"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="business_hours" className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Business Hours
              </Label>
              <Input
                id="business_hours"
                value={settings.business_hours || ''}
                onChange={(e) => setSettings({ ...settings, business_hours: e.target.value })}
                className="mt-2"
                placeholder="Monday - Friday: 9:00 AM - 6:00 PM"
              />
            </div>
          </TabsContent>

          <TabsContent value="branding" className="space-y-6">
            <div>
              <Label htmlFor="company_logo">Company Logo (PNG)</Label>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  id="company_logo"
                  type="file"
                  accept=".png,.jpg,.jpeg"
                  onChange={handleLogoUpload}
                  disabled={uploading}
                  className="flex-1"
                />
                <Upload className="h-4 w-4 text-muted-foreground" />
              </div>
              {settings.company_logo_url && (
                <p className="text-sm text-muted-foreground mt-1">
                  Current: {settings.company_logo_url}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="primary_color" className="flex items-center gap-2">
                  <Palette className="h-4 w-4" />
                  Primary Color
                </Label>
                <Input
                  id="primary_color"
                  type="color"
                  value={settings.primary_color || '#1e40af'}
                  onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                  className="mt-2 h-12"
                />
              </div>
              
              <div>
                <Label htmlFor="secondary_color">Secondary Color</Label>
                <Input
                  id="secondary_color"
                  type="color"
                  value={settings.secondary_color || '#64748b'}
                  onChange={(e) => setSettings({ ...settings, secondary_color: e.target.value })}
                  className="mt-2 h-12"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="letter_head_text">Letter Head Text</Label>
              <Input
                id="letter_head_text"
                value={settings.letter_head_text || ''}
                onChange={(e) => setSettings({ ...settings, letter_head_text: e.target.value })}
                className="mt-2"
                placeholder="Professional IT Services"
              />
            </div>
          </TabsContent>

          <TabsContent value="financial" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="tax_rate" className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Tax Rate (%)
                </Label>
                <Input
                  id="tax_rate"
                  type="number"
                  step="0.0001"
                  min="0"
                  max="1"
                  value={settings.tax_rate || 0.0875}
                  onChange={(e) => setSettings({ ...settings, tax_rate: parseFloat(e.target.value) || 0 })}
                  className="mt-2"
                  placeholder="0.0875"
                />
                <p className="text-sm text-muted-foreground mt-1">
                  Enter as decimal (e.g., 0.0875 for 8.75%)
                </p>
              </div>
              
              <div>
                <Label htmlFor="default_payment_terms">Default Payment Terms</Label>
                <Input
                  id="default_payment_terms"
                  value={settings.default_payment_terms || ''}
                  onChange={(e) => setSettings({ ...settings, default_payment_terms: e.target.value })}
                  className="mt-2"
                  placeholder="Net 30"
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="documents" className="space-y-6">
            <div>
              <Label htmlFor="footer_text" className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Footer Text
              </Label>
              <Input
                id="footer_text"
                value={settings.footer_text || ''}
                onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
                className="mt-2"
                placeholder="Thank you for your business"
              />
            </div>

            <div>
              <Label htmlFor="default_contract_terms">Default Contract Terms</Label>
              <Textarea
                id="default_contract_terms"
                value={settings.default_contract_terms || ''}
                onChange={(e) => setSettings({ ...settings, default_contract_terms: e.target.value })}
                rows={4}
                className="mt-2"
                placeholder="Standard terms and conditions apply"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-base">Signature Required</Label>
                <div className="text-sm text-muted-foreground">
                  Require signatures on all documents
                </div>
              </div>
              <Switch
                checked={settings.signature_required || false}
                onCheckedChange={(checked) => setSettings({ ...settings, signature_required: checked })}
              />
            </div>
          </TabsContent>

          <TabsContent value="integrations" className="space-y-6">
            <div className="text-center py-8 text-muted-foreground">
              <Settings className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Integration settings coming soon...</p>
              <p className="text-sm">API keys and third-party service configurations will be available here.</p>
            </div>
          </TabsContent>

          <Separator className="my-6" />
          
          <Button onClick={handleSave} disabled={loading} className="w-full">
            {loading ? "Saving..." : "Save Company Settings"}
          </Button>
        </Tabs>
      </CardContent>
    </Card>
  );
}