import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings, Save, Percent, FileText, Signature, Calendar } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export interface AdminConfig {
  taxRate: number;
  nonTaxableCategories: string[];
  contractTerm: string;
  legalLanguage: {
    terms: string;
    warranty: string;
    liability: string;
  };
  signwellConfig: {
    apiKey: string;
    webhookUrl: string;
    enabled: boolean;
  };
  wizardSettings: {
    showDiscoveryFields: boolean;
  };
}

const defaultConfig: AdminConfig = {
  taxRate: 8.0,
  nonTaxableCategories: ['Support', 'Training'],
  contractTerm: '36',
  legalLanguage: {
    terms: `This quote is valid for 30 days from the date of issue. Prices are subject to change without notice. Payment terms are Net 30. All services are subject to our standard terms and conditions available at our website.`,
    warranty: `All services are provided with a 30-day satisfaction guarantee. Hardware warranties are provided by the manufacturer. Software licenses are non-refundable once activated.`,
    liability: `Our liability is limited to the cost of services provided. We are not responsible for data loss, business interruption, or consequential damages. Client is responsible for data backup and disaster recovery planning.`
  },
  signwellConfig: {
    apiKey: '',
    webhookUrl: '',
    enabled: false
  },
  wizardSettings: {
    showDiscoveryFields: false
  }
};

interface AdminSettingsProps {
  config: AdminConfig;
  onConfigChange: (config: AdminConfig) => void;
}

const AdminSettings: React.FC<AdminSettingsProps> = ({ config, onConfigChange }) => {
  const [localConfig, setLocalConfig] = useState<AdminConfig>(config);
  const { toast } = useToast();

  const handleSave = () => {
    onConfigChange(localConfig);
    localStorage.setItem('adminConfig', JSON.stringify(localConfig));
    toast({
      title: "Settings Saved",
      description: "Admin configuration has been updated successfully.",
    });
  };

  const updateNonTaxableCategories = (categories: string) => {
    const categoryList = categories.split(',').map(cat => cat.trim()).filter(cat => cat);
    setLocalConfig({
      ...localConfig,
      nonTaxableCategories: categoryList
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Admin Settings
        </CardTitle>
        <CardDescription>
          Configure tax rates, legal language, and e-signature settings
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="tax" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="tax">Tax & Billing</TabsTrigger>
            <TabsTrigger value="contract">Contract Terms</TabsTrigger>
            <TabsTrigger value="legal">Legal Language</TabsTrigger>
            <TabsTrigger value="signature">E-Signature</TabsTrigger>
            <TabsTrigger value="wizard">Wizard</TabsTrigger>
          </TabsList>
          
          <TabsContent value="tax" className="space-y-4">
            <div>
              <Label htmlFor="taxRate" className="flex items-center gap-2">
                <Percent className="h-4 w-4" />
                Tax Rate (%)
              </Label>
              <Input
                id="taxRate"
                type="number"
                min="0"
                max="20"
                step="0.1"
                value={localConfig.taxRate}
                onChange={(e) => setLocalConfig({
                  ...localConfig,
                  taxRate: Number(e.target.value)
                })}
                className="mt-2"
              />
            </div>
            
            <div>
              <Label htmlFor="nonTaxable">Non-Taxable Categories</Label>
              <Input
                id="nonTaxable"
                value={localConfig.nonTaxableCategories.join(', ')}
                onChange={(e) => updateNonTaxableCategories(e.target.value)}
                placeholder="Support, Training, Licensing"
                className="mt-2"
              />
              <p className="text-sm text-muted-foreground mt-1">
                Comma-separated list of categories that should not be taxed
              </p>
            </div>
          </TabsContent>
          
          <TabsContent value="contract" className="space-y-4">
            <div>
              <Label htmlFor="contractTerm" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Contract Term Length
              </Label>
              <Select
                value={localConfig.contractTerm}
                onValueChange={(value) => setLocalConfig({
                  ...localConfig,
                  contractTerm: value
                })}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="Select contract term" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12">12 months</SelectItem>
                  <SelectItem value="24">24 months</SelectItem>
                  <SelectItem value="36">36 months (Standard)</SelectItem>
                  <SelectItem value="39">39 months (36 + 3 month trial)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground mt-1">
                This determines the legal language used in the Order Form
              </p>
            </div>
          </TabsContent>
          
          <TabsContent value="legal" className="space-y-4">
            <div>
              <Label htmlFor="terms">Terms and Conditions</Label>
              <Textarea
                id="terms"
                value={localConfig.legalLanguage.terms}
                onChange={(e) => setLocalConfig({
                  ...localConfig,
                  legalLanguage: {
                    ...localConfig.legalLanguage,
                    terms: e.target.value
                  }
                })}
                rows={4}
                className="mt-2"
              />
            </div>
            
            <div>
              <Label htmlFor="warranty">Warranty Information</Label>
              <Textarea
                id="warranty"
                value={localConfig.legalLanguage.warranty}
                onChange={(e) => setLocalConfig({
                  ...localConfig,
                  legalLanguage: {
                    ...localConfig.legalLanguage,
                    warranty: e.target.value
                  }
                })}
                rows={3}
                className="mt-2"
              />
            </div>
            
            <div>
              <Label htmlFor="liability">Liability Disclaimer</Label>
              <Textarea
                id="liability"
                value={localConfig.legalLanguage.liability}
                onChange={(e) => setLocalConfig({
                  ...localConfig,
                  legalLanguage: {
                    ...localConfig.legalLanguage,
                    liability: e.target.value
                  }
                })}
                rows={3}
                className="mt-2"
              />
            </div>
          </TabsContent>
          
          <TabsContent value="signature" className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="signwell-enabled"
                checked={localConfig.signwellConfig.enabled}
                onCheckedChange={(checked) => setLocalConfig({
                  ...localConfig,
                  signwellConfig: {
                    ...localConfig.signwellConfig,
                    enabled: checked
                  }
                })}
              />
              <Label htmlFor="signwell-enabled" className="flex items-center gap-2">
                <Signature className="h-4 w-4" />
                Enable Signwell Integration
              </Label>
            </div>
            
            {localConfig.signwellConfig.enabled && (
              <>
                <div>
                  <Label htmlFor="signwell-api">Signwell API Key</Label>
                  <Input
                    id="signwell-api"
                    type="password"
                    value={localConfig.signwellConfig.apiKey}
                    onChange={(e) => setLocalConfig({
                      ...localConfig,
                      signwellConfig: {
                        ...localConfig.signwellConfig,
                        apiKey: e.target.value
                      }
                    })}
                    placeholder="Enter your Signwell API key"
                    className="mt-2"
                  />
                </div>
                
                <div>
                  <Label htmlFor="webhook-url">Webhook URL (Optional)</Label>
                  <Input
                    id="webhook-url"
                    value={localConfig.signwellConfig.webhookUrl}
                    onChange={(e) => setLocalConfig({
                      ...localConfig,
                      signwellConfig: {
                        ...localConfig.signwellConfig,
                        webhookUrl: e.target.value
                      }
                    })}
                    placeholder="https://your-site.com/webhook"
                    className="mt-2"
                  />
                </div>
              </>
            )}
          </TabsContent>
          
          <TabsContent value="wizard" className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="discovery-fields"
                checked={localConfig.wizardSettings.showDiscoveryFields}
                onCheckedChange={(checked) => setLocalConfig({
                  ...localConfig,
                  wizardSettings: {
                    ...localConfig.wizardSettings,
                    showDiscoveryFields: checked
                  }
                })}
              />
              <Label htmlFor="discovery-fields">
                Show Discovery Fields in Wizard
              </Label>
            </div>
            <p className="text-sm text-muted-foreground">
              When enabled, the wizard will show "Current IT Setup" and "Pain Points" fields for gathering additional discovery information.
            </p>
          </TabsContent>
        </Tabs>
        
        <Button onClick={handleSave} className="w-full mt-6">
          <Save className="h-4 w-4 mr-2" />
          Save Configuration
        </Button>
      </CardContent>
    </Card>
  );
};

export { AdminSettings, defaultConfig };