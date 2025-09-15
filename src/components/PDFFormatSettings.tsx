import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { LogoPositionTool } from '@/components/LogoPositionTool';
import { FileText, Palette, Layout, Download, ImageIcon } from 'lucide-react';

export interface PDFFormatConfig {
  // Page Layout
  format: 'a4' | 'letter';
  orientation: 'portrait' | 'landscape';
  margin: number;
  
  // Typography
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  
  // Colors and Branding
  primaryColor: string;
  textColor: string;
  backgroundColor: string;
  showLogo: boolean;
  logoSize: number;
  logoUrl?: string;
  logoPosition: string;
  
  // Headers for different document types
  headers: {
    quote: {
      enabled: boolean;
      text: string;
    };
    nda: {
      enabled: boolean;
      text: string;
    };
    orderForm: {
      enabled: boolean;
      text: string;
    };
  };
  
  // Footer
  showFooter: boolean;
  footerText: string;
  showPageNumbers: boolean;
  
  // Content Layout
  showBorder: boolean;
  contentSpacing: number;
  sectionSpacing: number;
}

const defaultConfig: PDFFormatConfig = {
  format: 'a4',
  orientation: 'portrait',
  margin: 0.15, // Much smaller margins for better page utilization
  fontFamily: 'Arial, sans-serif',
  fontSize: 12,
  lineHeight: 1.6,
  primaryColor: '#333333',
  textColor: '#000000',
  backgroundColor: '#ffffff',
  showLogo: true,
  logoSize: 60,
  logoPosition: 'center-top',
  headers: {
    quote: {
      enabled: true,
      text: 'Service Quote'
    },
    nda: {
      enabled: true,
      text: 'Non-Disclosure Agreement'
    },
    orderForm: {
      enabled: true,
      text: 'Service Order Form - MSA'
    }
  },
  showFooter: true,
  footerText: 'Confidential and Proprietary',
  showPageNumbers: true,
  showBorder: false,
  contentSpacing: 20,
  sectionSpacing: 30
};

export function PDFFormatSettings() {
  const [config, setConfig] = useState<PDFFormatConfig>(defaultConfig);
  const [isModified, setIsModified] = useState(false);

  // Load saved configuration on mount
  useEffect(() => {
    const loadSettings = async () => {
      // Load PDF format settings
      const savedConfig = localStorage.getItem('pdfFormatConfig');
      let currentConfig = defaultConfig;
      
      if (savedConfig) {
        try {
          const parsedConfig = JSON.parse(savedConfig);
          currentConfig = { ...defaultConfig, ...parsedConfig };
        } catch (error) {
          console.warn('Failed to load PDF format config:', error);
        }
      }
      
          // Load company settings for colors and logo
      try {
        const { data: companyData } = await supabase
          .from('company_settings')
          .select('primary_color, secondary_color, company_logo_url')
          .limit(1)
          .maybeSingle();
        
        if (companyData) {
          // Keep colors as hex for direct use (no HSL conversion)
          if (companyData.primary_color) {
            currentConfig.primaryColor = companyData.primary_color;
          }
          
          // Add company logo if available
          if (companyData.company_logo_url) {
            currentConfig.logoUrl = companyData.company_logo_url;
          }
        }
      } catch (error) {
        console.error('Error loading company settings:', error);
      }
      
      setConfig(currentConfig);
    };
    
    loadSettings();
  }, []);

  const handleConfigChange = (key: keyof PDFFormatConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
    setIsModified(true);
  };

  const saveConfiguration = () => {
    try {
      localStorage.setItem('pdfFormatConfig', JSON.stringify(config));
      setIsModified(false);
      toast.success('PDF format settings saved successfully. Existing NDAs will use these settings when downloaded.');
    } catch (error) {
      toast.error('Failed to save PDF format settings');
    }
  };

  const handleLogoUpload = async (file: File) => {
    try {
      // Create form data for upload
      const formData = new FormData();
      formData.append('file', file);
      
      // For now, create a local URL preview
      // In production, you'd upload to your storage service
      const localUrl = URL.createObjectURL(file);
      handleConfigChange('logoUrl', localUrl);
      
      toast.success('Logo uploaded successfully');
    } catch (error) {
      console.error('Logo upload failed:', error);
      toast.error('Failed to upload logo');
    }
  };

  const resetToDefaults = () => {
    setConfig(defaultConfig);
    setIsModified(true);
  };

  const exportConfig = () => {
    const dataStr = JSON.stringify(config, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pdf-format-config.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
              <FileText className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <CardTitle>PDF Format Settings</CardTitle>
              <p className="text-sm text-muted-foreground">
                Customize how your PDFs are formatted and styled
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportConfig}>
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
            <Button variant="outline" size="sm" onClick={resetToDefaults}>
              Reset
            </Button>
            <Button 
              onClick={saveConfiguration}
              disabled={!isModified}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="layout" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="layout">
              <Layout className="w-4 h-4 mr-2" />
              Layout
            </TabsTrigger>
            <TabsTrigger value="typography">
              <FileText className="w-4 h-4 mr-2" />
              Typography
            </TabsTrigger>
            <TabsTrigger value="branding">
              <Palette className="w-4 h-4 mr-2" />
              Branding
            </TabsTrigger>
            <TabsTrigger value="logo">
              <ImageIcon className="w-4 h-4 mr-2" />
              Logo
            </TabsTrigger>
            <TabsTrigger value="content">Content</TabsTrigger>
          </TabsList>

          <TabsContent value="layout" className="space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="format">Page Format</Label>
                <Select 
                  value={config.format} 
                  onValueChange={(value) => handleConfigChange('format', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="a4">A4 (210×297mm)</SelectItem>
                    <SelectItem value="letter">Letter (8.5×11")</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="orientation">Orientation</Label>
                <Select 
                  value={config.orientation} 
                  onValueChange={(value) => handleConfigChange('orientation', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="portrait">Portrait</SelectItem>
                    <SelectItem value="landscape">Landscape</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="margin">Margin (inches)</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  value={config.margin}
                  onChange={(e) => handleConfigChange('margin', parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="typography" className="space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fontFamily">Font Family</Label>
                <Select 
                  value={config.fontFamily} 
                  onValueChange={(value) => handleConfigChange('fontFamily', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Arial, sans-serif">Arial</SelectItem>
                    <SelectItem value="Times New Roman, serif">Times New Roman</SelectItem>
                    <SelectItem value="Calibri, sans-serif">Calibri</SelectItem>
                    <SelectItem value="Georgia, serif">Georgia</SelectItem>
                    <SelectItem value="Verdana, sans-serif">Verdana</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="fontSize">Font Size (px)</Label>
                <Input
                  type="number"
                  min="8"
                  max="24"
                  value={config.fontSize}
                  onChange={(e) => handleConfigChange('fontSize', parseInt(e.target.value) || 12)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="lineHeight">Line Height</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="1"
                  max="3"
                  value={config.lineHeight}
                  onChange={(e) => handleConfigChange('lineHeight', parseFloat(e.target.value) || 1.6)}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="branding" className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="primaryColor">Primary Color</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={config.primaryColor}
                    onChange={(e) => handleConfigChange('primaryColor', e.target.value)}
                    className="w-16 h-10"
                  />
                  <Input
                    type="text"
                    value={config.primaryColor}
                    onChange={(e) => handleConfigChange('primaryColor', e.target.value)}
                    placeholder="#333333"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="textColor">Text Color</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={config.textColor}
                    onChange={(e) => handleConfigChange('textColor', e.target.value)}
                    className="w-16 h-10"
                  />
                  <Input
                    type="text"
                    value={config.textColor}
                    onChange={(e) => handleConfigChange('textColor', e.target.value)}
                    placeholder="#000000"
                  />
                </div>
              </div>
            </div>
            
          </TabsContent>

          <TabsContent value="logo" className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="showLogo">Show Company Logo</Label>
                <Switch
                  checked={config.showLogo}
                  onCheckedChange={(checked) => handleConfigChange('showLogo', checked)}
                />
              </div>
              
              {config.showLogo && (
                <>
                  <LogoPositionTool
                    logoUrl={config.logoUrl}
                    logoSize={config.logoSize}
                    logoPosition={config.logoPosition}
                    onLogoSizeChange={(size) => handleConfigChange('logoSize', size)}
                    onLogoPositionChange={(position) => handleConfigChange('logoPosition', position)}
                    onLogoUpload={handleLogoUpload}
                  />
                  
                  {config.logoUrl && (
                    <div className="mt-4 p-4 border rounded-lg bg-muted/20">
                      <p className="text-sm font-medium mb-2">Logo Preview:</p>
                      <div className="flex items-center space-x-4">
                        <img 
                          src={config.logoUrl} 
                          alt="Logo preview" 
                          className="max-w-24 max-h-24 object-contain border rounded bg-white p-2"
                        />
                        <div className="text-xs text-muted-foreground">
                          <p>Size: {config.logoSize}px</p>
                          <p>Position: {config.logoPosition.replace('-', ' ')}</p>
                          <p>This is how your logo will appear in the PDF</p>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </TabsContent>

          <TabsContent value="content" className="space-y-6">
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium mb-4">Document Headers</h3>
                <div className="space-y-6">
                  {/* Quote Header */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-medium">Quote Header</Label>
                      <Switch
                        checked={config.headers.quote.enabled}
                        onCheckedChange={(checked) => 
                          handleConfigChange('headers', {
                            ...config.headers,
                            quote: { ...config.headers.quote, enabled: checked }
                          })
                        }
                      />
                    </div>
                    {config.headers.quote.enabled && (
                      <Input
                        value={config.headers.quote.text}
                        onChange={(e) => 
                          handleConfigChange('headers', {
                            ...config.headers,
                            quote: { ...config.headers.quote, text: e.target.value }
                          })
                        }
                        placeholder="Enter quote header text"
                      />
                    )}
                  </div>

                  {/* NDA Header */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-medium">NDA Header</Label>
                      <Switch
                        checked={config.headers.nda.enabled}
                        onCheckedChange={(checked) => 
                          handleConfigChange('headers', {
                            ...config.headers,
                            nda: { ...config.headers.nda, enabled: checked }
                          })
                        }
                      />
                    </div>
                    {config.headers.nda.enabled && (
                      <Input
                        value={config.headers.nda.text}
                        onChange={(e) => 
                          handleConfigChange('headers', {
                            ...config.headers,
                            nda: { ...config.headers.nda, text: e.target.value }
                          })
                        }
                        placeholder="Enter NDA header text"
                      />
                    )}
                  </div>

                  {/* Order Form Header */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-medium">Order Form Header</Label>
                      <Switch
                        checked={config.headers.orderForm.enabled}
                        onCheckedChange={(checked) => 
                          handleConfigChange('headers', {
                            ...config.headers,
                            orderForm: { ...config.headers.orderForm, enabled: checked }
                          })
                        }
                      />
                    </div>
                    {config.headers.orderForm.enabled && (
                      <Input
                        value={config.headers.orderForm.text}
                        onChange={(e) => 
                          handleConfigChange('headers', {
                            ...config.headers,
                            orderForm: { ...config.headers.orderForm, text: e.target.value }
                          })
                        }
                        placeholder="Enter order form header text"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
            
            <Separator />
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="showFooter">Show Footer</Label>
                <Switch
                  checked={config.showFooter}
                  onCheckedChange={(checked) => handleConfigChange('showFooter', checked)}
                />
              </div>
              
              {config.showFooter && (
                <div className="space-y-2">
                  <Label htmlFor="footerText">Footer Text</Label>
                  <Input
                    value={config.footerText}
                    onChange={(e) => handleConfigChange('footerText', e.target.value)}
                    placeholder="Enter footer text"
                  />
                </div>
              )}
            </div>
            
            <Separator />
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contentSpacing">Content Spacing (px)</Label>
                <Input
                  type="number"
                  min="0"
                  max="50"
                  value={config.contentSpacing}
                  onChange={(e) => handleConfigChange('contentSpacing', parseInt(e.target.value) || 20)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="sectionSpacing">Section Spacing (px)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={config.sectionSpacing}
                  onChange={(e) => handleConfigChange('sectionSpacing', parseInt(e.target.value) || 30)}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

// Export function to get current PDF format configuration
export function getPDFFormatConfig(): PDFFormatConfig {
  try {
    const savedConfig = localStorage.getItem('pdfFormatConfig');
    if (savedConfig) {
      const parsedConfig = JSON.parse(savedConfig);
      return { ...defaultConfig, ...parsedConfig };
    }
  } catch (error) {
    console.warn('Failed to load PDF format config:', error);
  }
  return defaultConfig;
}