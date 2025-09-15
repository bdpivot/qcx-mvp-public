import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { FileText, ArrowLeft, Plus, Edit, Trash2, PenTool, FileSignature, Calendar, Type } from "lucide-react";
import { SIGNATURE_PLACEHOLDERS, QUOTE_PLACEHOLDERS } from '@/lib/signaturePlaceholders';

export default function LegalTemplates() {
  const { profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    template_type: "nda",
    content: "",
    is_active: true
  });

  useEffect(() => {
    if (!isAdmin) {
      navigate('/');
      return;
    }
    fetchTemplates();
  }, [isAdmin]);

  const fetchTemplates = async () => {
    try {
      const { data, error } = await supabase
        .from('legal_templates')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTemplates(data || []);
    } catch (error) {
      console.error('Error fetching templates:', error);
      toast({
        title: "Error",
        description: "Failed to load templates",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingTemplate) {
        // Update existing template
        const { error } = await supabase
          .from('legal_templates')
          .update(formData)
          .eq('id', editingTemplate.id);

        if (error) throw error;

        toast({
          title: "Template Updated",
          description: "Legal template has been updated successfully.",
        });
      } else {
        // Create new template
        const { error } = await supabase
          .from('legal_templates')
          .insert({
            ...formData,
            created_by: profile?.user_id
          });

        if (error) throw error;

        toast({
          title: "Template Created",
          description: "Legal template has been created successfully.",
        });
      }

      // Reset form
      setFormData({
        name: "",
        description: "",
        template_type: "nda",
        content: "",
        is_active: true
      });
      setIsCreating(false);
      setEditingTemplate(null);
      fetchTemplates();
    } catch (error: any) {
      console.error('Error saving template:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to save template",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (template: any) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description || "",
      template_type: template.template_type,
      content: template.content,
      is_active: template.is_active
    });
    setIsCreating(true);
  };

  const handleDelete = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;

    try {
      const { error } = await supabase
        .from('legal_templates')
        .delete()
        .eq('id', templateId);

      if (error) throw error;

      toast({
        title: "Template Deleted",
        description: "Legal template has been deleted successfully.",
      });
      
      fetchTemplates();
    } catch (error: any) {
      console.error('Error deleting template:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete template",
        variant: "destructive",
      });
    }
  };

  const templateTypes = [
    { value: 'nda', label: 'Non-Disclosure Agreement' },
    { value: 'msa', label: 'Master Service Agreement' },
    { value: 'microsoft_terms', label: 'Microsoft Terms' },
    { value: 'service_agreement', label: 'Service Agreement' },
    { value: 'privacy_policy', label: 'Privacy Policy' },
    { value: 'custom', label: 'Custom Template' }
  ];

  if (loading && !isCreating) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                  <FileText className="h-4 w-4 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Legal Templates</h1>
                  <p className="text-sm text-muted-foreground">Manage legal document templates</p>
                </div>
              </div>
            </div>
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="h-4 w-4 mr-2" />
              New Template
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {isCreating && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>{editingTemplate ? 'Edit Template' : 'Create New Template'}</CardTitle>
              <CardDescription>
                {editingTemplate ? 'Update the legal template' : 'Create a new legal document template'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="name">Template Name *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Standard NDA"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="template_type">Template Type *</Label>
                    <Select 
                      value={formData.template_type} 
                      onValueChange={(value) => setFormData(prev => ({ ...prev, template_type: value }))}
                      required
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select template type" />
                      </SelectTrigger>
                      <SelectContent>
                        {templateTypes.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Input
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Brief description of the template"
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                  <div className="lg:col-span-3">
                    <Label htmlFor="content">Template Content *</Label>
                    <Textarea
                      id="content"
                      value={formData.content}
                      onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
                      placeholder="Enter the template content with placeholders..."
                      rows={15}
                      className="font-mono text-sm"
                      required
                    />
                    <div className="text-sm text-muted-foreground mt-2 space-y-1">
                      <p><strong>Text Placeholders:</strong> [CLIENT_NAME], [CLIENT_COMPANY], [COMPANY_NAME], [DATE], [STATE/PROVINCE]</p>
                      <p><strong>Signature Placeholders:</strong> [CLIENT_SIGNATURE], [CLIENT_INITIALS], [SIGNATURE_DATE], [CLIENT_PRINTED_NAME]</p>
                    </div>
                  </div>
                  
                  <div className="lg:col-span-1">
                    <Label className="text-sm font-medium">Placeholders</Label>
                    <div className="mt-2 space-y-4">
                      {/* Signature Placeholders */}
                      <div>
                        <h4 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Signature Fields</h4>
                        <div className="space-y-2">
                          {SIGNATURE_PLACEHOLDERS.map((placeholder) => (
                            <div key={placeholder.placeholder} className="border rounded-lg p-3 bg-card">
                              <div className="flex items-center gap-2 mb-1">
                                {placeholder.type === 'signature' && <PenTool className="h-3 w-3 text-primary" />}
                                {placeholder.type === 'initial' && <FileSignature className="h-3 w-3 text-primary" />}
                                {placeholder.type === 'date' && <Calendar className="h-3 w-3 text-primary" />}
                                {placeholder.type === 'text' && <Type className="h-3 w-3 text-primary" />}
                                <span className="text-xs font-medium">{placeholder.label}</span>
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="w-full text-xs h-7 font-mono"
                                onClick={() => {
                                  const textarea = document.getElementById('content') as HTMLTextAreaElement;
                                  if (textarea) {
                                    const start = textarea.selectionStart;
                                    const end = textarea.selectionEnd;
                                    const current = formData.content;
                                    const newContent = current.substring(0, start) + placeholder.placeholder + current.substring(end);
                                    setFormData(prev => ({ ...prev, content: newContent }));
                                    
                                    // Restore cursor position
                                    setTimeout(() => {
                                      textarea.focus();
                                      textarea.setSelectionRange(start + placeholder.placeholder.length, start + placeholder.placeholder.length);
                                    }, 0);
                                  }
                                }}
                              >
                                {placeholder.placeholder}
                              </Button>
                              <p className="text-xs text-muted-foreground mt-1">{placeholder.description}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Quote Placeholders */}
                      <div>
                        <h4 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Quote Information</h4>
                        <div className="space-y-2 max-h-80 overflow-y-auto">
                          {QUOTE_PLACEHOLDERS.map((placeholder) => (
                            <div key={placeholder.placeholder} className="border rounded-lg p-2 bg-card">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="w-full text-xs h-7 font-mono mb-1"
                                onClick={() => {
                                  const textarea = document.getElementById('content') as HTMLTextAreaElement;
                                  if (textarea) {
                                    const start = textarea.selectionStart;
                                    const end = textarea.selectionEnd;
                                    const current = formData.content;
                                    const newContent = current.substring(0, start) + placeholder.placeholder + current.substring(end);
                                    setFormData(prev => ({ ...prev, content: newContent }));
                                    
                                    // Restore cursor position
                                    setTimeout(() => {
                                      textarea.focus();
                                      textarea.setSelectionRange(start + placeholder.placeholder.length, start + placeholder.placeholder.length);
                                    }, 0);
                                  }
                                }}
                              >
                                {placeholder.placeholder}
                              </Button>
                              <p className="text-xs text-muted-foreground">{placeholder.label}</p>
                              {placeholder.requiresQuoteData && (
                                <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">⚠ Requires quote data</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                      className="rounded"
                    />
                    <span className="text-sm">Active Template</span>
                  </label>
                </div>

                <div className="flex gap-4">
                  <Button type="submit" disabled={loading}>
                    {loading ? "Saving..." : (editingTemplate ? "Update Template" : "Create Template")}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                      setIsCreating(false);
                      setEditingTemplate(null);
                      setFormData({
                        name: "",
                        description: "",
                        template_type: "nda",
                        content: "",
                        is_active: true
                      });
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Existing Templates</h2>
          </div>

          {templates.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Templates Created</h3>
                <p className="text-muted-foreground mb-4">
                  Create your first legal template to streamline document generation
                </p>
                <Button onClick={() => setIsCreating(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Template
                </Button>
              </CardContent>
            </Card>
          ) : (
            templates.map((template) => (
              <Card key={template.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-lg">{template.name}</h3>
                        <Badge variant={template.is_active ? "default" : "secondary"}>
                          {template.is_active ? "Active" : "Inactive"}
                        </Badge>
                        <Badge variant="outline">
                          {templateTypes.find(t => t.value === template.template_type)?.label}
                        </Badge>
                      </div>
                      {template.description && (
                        <p className="text-muted-foreground mb-2">{template.description}</p>
                      )}
                      <div className="text-sm text-muted-foreground">
                        <p><span className="font-medium">Created:</span> {new Date(template.created_at).toLocaleDateString()}</p>
                        <p><span className="font-medium">Updated:</span> {new Date(template.updated_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleEdit(template)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleDelete(template.id)}>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </main>
    </div>
  );
}