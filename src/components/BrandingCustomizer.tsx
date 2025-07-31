import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { safeJsonParse, sanitizeInput, validateApiKey } from "@/lib/security";

interface BrandingSettings {
  companyName: string;
  companyLogo: string;
  primaryColor: string;
  secondaryColor: string;
  signwellApiKey: string;
}

export const BrandingCustomizer = () => {
  const { toast } = useToast();
  const [settings, setSettings] = useState<BrandingSettings>({
    companyName: "QCX MVP",
    companyLogo: "",
    primaryColor: "#2563eb",
    secondaryColor: "#1e40af",
    signwellApiKey: "",
  });

  useEffect(() => {
    const savedSettings = localStorage.getItem("qcx-branding");
    if (savedSettings) {
      const defaultSettings = {
        companyName: "QCX MVP",
        companyLogo: "",
        primaryColor: "#2563eb",
        secondaryColor: "#1e40af",
        signwellApiKey: "",
      };
      setSettings(safeJsonParse(savedSettings, defaultSettings));
    }
  }, []);

  const handleSave = () => {
    // Validate API key if provided
    if (settings.signwellApiKey && !validateApiKey(settings.signwellApiKey)) {
      toast({
        title: "Invalid API Key",
        description: "Please check your Signwell API key format.",
        variant: "destructive"
      });
      return;
    }

    // Sanitize settings before saving
    const sanitizedSettings = {
      companyName: sanitizeInput(settings.companyName),
      companyLogo: sanitizeInput(settings.companyLogo),
      primaryColor: settings.primaryColor,
      secondaryColor: settings.secondaryColor,
      signwellApiKey: settings.signwellApiKey
    };

    localStorage.setItem("qcx-branding", JSON.stringify(sanitizedSettings));
    
    // Apply custom CSS variables for theming
    const root = document.documentElement;
    root.style.setProperty("--primary", sanitizedSettings.primaryColor);
    root.style.setProperty("--primary-foreground", "#ffffff");
    
    toast({
      title: "Branding Updated",
      description: "Your customizations have been saved and applied.",
    });
  };

  const handleInputChange = (field: keyof BrandingSettings, value: string) => {
    // Sanitize input on change for text fields
    const sanitizedValue = field === 'primaryColor' || field === 'secondaryColor' 
      ? value 
      : sanitizeInput(value);
    
    setSettings(prev => ({ ...prev, [field]: sanitizedValue }));
  };

  return (
    <div className="container mx-auto py-8 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-primary">QCX MVP Customization</h1>
        <p className="text-muted-foreground">Customize your branding and integrations</p>
      </div>

      <Tabs defaultValue="branding" className="max-w-2xl mx-auto">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle>Brand Customization</CardTitle>
              <CardDescription>
                Customize your company branding and colors
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="companyName">Company Name</Label>
                <Input
                  id="companyName"
                  value={settings.companyName}
                  onChange={(e) => handleInputChange("companyName", e.target.value)}
                  placeholder="Your Company Name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="companyLogo">Company Logo URL</Label>
                <Input
                  id="companyLogo"
                  value={settings.companyLogo}
                  onChange={(e) => handleInputChange("companyLogo", e.target.value)}
                  placeholder="https://your-logo-url.com/logo.png"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="primaryColor">Primary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="primaryColor"
                      type="color"
                      value={settings.primaryColor}
                      onChange={(e) => handleInputChange("primaryColor", e.target.value)}
                      className="w-16 h-10"
                    />
                    <Input
                      value={settings.primaryColor}
                      onChange={(e) => handleInputChange("primaryColor", e.target.value)}
                      placeholder="#2563eb"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="secondaryColor">Secondary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="secondaryColor"
                      type="color"
                      value={settings.secondaryColor}
                      onChange={(e) => handleInputChange("secondaryColor", e.target.value)}
                      className="w-16 h-10"
                    />
                    <Input
                      value={settings.secondaryColor}
                      onChange={(e) => handleInputChange("secondaryColor", e.target.value)}
                      placeholder="#1e40af"
                    />
                  </div>
                </div>
              </div>

              <Button onClick={handleSave} className="w-full">
                Save Branding Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <Card>
            <CardHeader>
              <CardTitle>API Integrations</CardTitle>
              <CardDescription>
                Configure your third-party service connections
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="signwellApiKey">Signwell API Key</Label>
                <Input
                  id="signwellApiKey"
                  type="password"
                  value={settings.signwellApiKey}
                  onChange={(e) => handleInputChange("signwellApiKey", e.target.value)}
                  placeholder="Enter your Signwell API key"
                />
                <p className="text-sm text-muted-foreground">
                  Get your API key from <a href="https://www.signwell.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Signwell Dashboard</a>
                </p>
                <div className="bg-blue-50 border border-blue-200 rounded-md p-3 mt-2">
                  <p className="text-sm text-blue-800">
                    <strong>Production Ready:</strong> With Supabase backend integration, API keys are now securely stored 
                    in the backend environment. This component provides local configuration for testing purposes.
                  </p>
                </div>
              </div>

              <Button onClick={handleSave} className="w-full">
                Save Integration Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};