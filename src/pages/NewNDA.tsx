import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { FileSignature, ArrowLeft } from "lucide-react";
import { formatOrdinalDate } from "@/lib/dateUtils";
import { sanitizeInput, validateEmail } from "@/lib/security";
import { parseSignaturePlaceholders, processAllPlaceholders, createSignwellFieldsFromPlaceholders, QuoteData } from "@/lib/signaturePlaceholders";
import { formatCurrency } from "@/lib/formatters";

export default function NewNDA() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [quoteData, setQuoteData] = useState<QuoteData | null>(null);
  const [formData, setFormData] = useState({
    clientName: "",
    clientEmail: "",
    clientCompany: "",
    templateId: "",
    customContent: "",
    quoteId: ""
  });

  useEffect(() => {
    fetchTemplates();
    // Check if we're coming from a quote (via URL params or state)
    const urlParams = new URLSearchParams(window.location.search);
    const quoteId = urlParams.get('quote');
    if (quoteId) {
      setFormData(prev => ({ ...prev, quoteId }));
      fetchQuoteData(quoteId);
    }
  }, []);

  const fetchQuoteData = async (quoteId: string) => {
    try {
      const { data, error } = await supabase
        .from('quotes')
        .select('*')
        .eq('id', quoteId)
        .single();

      if (error) throw error;
      
      if (data) {
        // Convert to QuoteData format
        const quote: QuoteData = {
          id: data.id,
          quote_number: data.quote_number,
          company_name: data.company_name,
          contact_name: data.contact_name,
          contact_email: data.contact_email,
          total_amount: data.total_amount,
          quote_data: data.quote_data as QuoteData['quote_data']
        };
        
        setQuoteData(quote);
        
        // Pre-fill form with quote data
        setFormData(prev => ({
          ...prev,
          clientName: quote.contact_name,
          clientEmail: quote.contact_email,
          clientCompany: quote.company_name
        }));
      }
    } catch (error) {
      console.error('Error fetching quote data:', error);
      toast({
        title: "Warning",
        description: "Could not load quote data. You can still create the NDA manually.",
        variant: "destructive",
      });
    }
  };

  const fetchTemplates = async () => {
    try {
      const { data, error } = await supabase
        .from('legal_templates')
        .select('*')
        .eq('template_type', 'nda')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setTemplates(data || []);
      
      // Auto-select first template if available
      if (data && data.length > 0) {
        setFormData(prev => ({ ...prev, templateId: data[0].id }));
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
      toast({
        title: "Error",
        description: "Failed to load NDA templates",
        variant: "destructive",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setLoading(true);
    try {
      // Validate and sanitize input data
      const sanitizedData = {
        clientName: sanitizeInput(formData.clientName),
        clientEmail: sanitizeInput(formData.clientEmail),
        clientCompany: sanitizeInput(formData.clientCompany),
        templateId: formData.templateId,
        customContent: sanitizeInput(formData.customContent)
      };

      // Validate required fields
      if (!sanitizedData.clientName.trim()) {
        throw new Error("Client name is required");
      }

      if (!validateEmail(sanitizedData.clientEmail)) {
        throw new Error("Please enter a valid email address");
      }

      // Get template content
      const selectedTemplate = templates.find(t => t.id === sanitizedData.templateId);
      if (!selectedTemplate) {
        throw new Error("Please select a template");
      }

      // Parse signature placeholders before processing content
      const signaturePlaceholders = parseSignaturePlaceholders(selectedTemplate.content);
      const signwellFields = createSignwellFieldsFromPlaceholders(signaturePlaceholders);

      // Use enhanced placeholder processing that handles both quote and text placeholders
      const currentDate = new Date();
      const formattedDate = formatOrdinalDate(currentDate);
      
      const textReplacements = {
        'CLIENT_COMPANY': sanitizedData.clientCompany || sanitizedData.clientName,
        'CLIENT_NAME': sanitizedData.clientName,
        'DATE': formattedDate,
        'MONTH': currentDate.toLocaleDateString('en-US', { month: 'long' }),
        'YEAR': currentDate.getFullYear().toString(),
        'COMPANY_NAME': profile.company_name || "Your Company"
      };

      let content = processAllPlaceholders(selectedTemplate.content, textReplacements, quoteData || undefined);

      // Add custom content if provided
      if (sanitizedData.customContent) {
        content += "\n\nADDITIONAL TERMS:\n" + sanitizedData.customContent;
      }

      // Set expiry date (30 days from now)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30);

      const { data, error } = await supabase
        .from('ndas')
        .insert({
          client_name: sanitizedData.clientName,
          client_email: sanitizedData.clientEmail,
          client_company: sanitizedData.clientCompany,
          rep_id: profile.id,
          template_id: sanitizedData.templateId,
          content: content,
          expires_at: expiresAt.toISOString(),
          status: 'draft',
          // Store signature field configuration for later use with Signwell
          signature_fields: signwellFields.length > 0 ? JSON.stringify(signwellFields) : null
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "NDA Created",
        description: "NDA has been created successfully. You can now send it for signature.",
      });

      navigate(`/nda/${data.id}`);
    } catch (error: any) {
      console.error('Error creating NDA:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create NDA",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                <FileSignature className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Create New NDA</h1>
                <p className="text-sm text-muted-foreground">Generate an NDA for client discovery process</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Client Information</CardTitle>
            <CardDescription>
              Enter the client details for the Non-Disclosure Agreement
            </CardDescription>
          </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Quote Information Display */}
                {quoteData && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                    <h3 className="font-medium text-blue-900 mb-2">Quote Information Linked</h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Quote #:</span> {quoteData.quote_number}
                      </div>
                      <div>
                        <span className="font-medium">Total:</span> {formatCurrency(quoteData.total_amount)}
                      </div>
                      <div>
                        <span className="font-medium">Company:</span> {quoteData.company_name}
                      </div>
                      <div>
                        <span className="font-medium">Contact:</span> {quoteData.contact_name}
                      </div>
                    </div>
                    <p className="text-xs text-blue-700 mt-2">
                      ✓ Quote data will be automatically included in the NDA template where QUOTE_* placeholders are used.
                    </p>
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="clientName">Client Name *</Label>
                  <Input
                    id="clientName"
                    value={formData.clientName}
                    onChange={(e) => setFormData(prev => ({ ...prev, clientName: e.target.value }))}
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="clientEmail">Client Email *</Label>
                  <Input
                    id="clientEmail"
                    type="email"
                    value={formData.clientEmail}
                    onChange={(e) => setFormData(prev => ({ ...prev, clientEmail: e.target.value }))}
                    placeholder="john@company.com"
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="clientCompany">Client Company</Label>
                <Input
                  id="clientCompany"
                  value={formData.clientCompany}
                  onChange={(e) => setFormData(prev => ({ ...prev, clientCompany: e.target.value }))}
                  placeholder="ABC Corporation"
                />
              </div>

              <div>
                <Label htmlFor="template">NDA Template *</Label>
                <Select 
                  value={formData.templateId} 
                  onValueChange={(value) => setFormData(prev => ({ ...prev, templateId: value }))}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an NDA template" />
                  </SelectTrigger>
                  <SelectContent className="bg-background border shadow-md z-50">
                    {templates.length > 0 ? (
                      templates.map((template) => (
                        <SelectItem key={template.id} value={template.id} className="hover:bg-accent">
                          {template.name}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-templates-available" disabled>
                        No templates available
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="customContent">Additional Terms (Optional)</Label>
                <Textarea
                  id="customContent"
                  value={formData.customContent}
                  onChange={(e) => setFormData(prev => ({ ...prev, customContent: e.target.value }))}
                  placeholder="Any additional terms or modifications to the standard NDA..."
                  rows={4}
                />
              </div>

              <div className="flex gap-4">
                <Button type="submit" disabled={loading}>
                  {loading ? "Creating..." : "Create NDA"}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate(-1)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}