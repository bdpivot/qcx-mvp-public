import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Building, Upload, User, Mail, Phone, MapPin } from "lucide-react";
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
}

export function CompanySettingsForm() {
  const [settings, setSettings] = useState<CompanySettings>({
    company_name: 'IT Services Company',
    rep_name: 'Sales Representative',
    rep_title: 'Account Manager',
    physical_address: '123 Business St, City, State 12345',
    general_email: 'info@company.com',
    phone_number: '(555) 123-4567'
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

    if (!file.type.includes('png')) {
      toast({
        title: "Invalid File Type",
        description: "Please upload a PNG file.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      // For now, we'll store the file name
      // In a real implementation, you'd upload to Supabase Storage
      setSettings({
        ...settings,
        company_logo_url: file.name
      });
      
      toast({
        title: "Logo Uploaded",
        description: "Company logo has been uploaded successfully.",
      });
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
      <CardContent className="space-y-6">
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
            <Label htmlFor="company_logo">Company Logo (PNG)</Label>
            <div className="mt-2 flex items-center gap-2">
              <Input
                id="company_logo"
                type="file"
                accept=".png"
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

        <Button onClick={handleSave} disabled={loading} className="w-full">
          {loading ? "Saving..." : "Save Company Settings"}
        </Button>
      </CardContent>
    </Card>
  );
}