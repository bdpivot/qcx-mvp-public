import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { FileText, Clock, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Template {
  id: string;
  name: string;
  description: string;
  template_items: any[];
  created_at: string;
}

interface RecentQuote {
  id: string;
  contact_name: string;
  contact_email: string;
  created_at: string;
  quote_data: any[];
}

interface QuoteTemplateSelectorProps {
  templates: Template[];
  recentQuotes: RecentQuote[];
  onLoadTemplate: (template: Template) => void;
  onLoadQuote: (quote: RecentQuote) => void;
  onManageTemplates: () => void;
  showTemplateManager: boolean;
  isAdmin: boolean;
}

export const QuoteTemplateSelector: React.FC<QuoteTemplateSelectorProps> = ({
  templates,
  recentQuotes,
  onLoadTemplate,
  onLoadQuote,
  onManageTemplates,
  showTemplateManager,
  isAdmin
}) => {
  const { toast } = useToast();

  const handleLoadTemplate = (templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    if (template) {
      onLoadTemplate(template);
    } else {
      toast({
        title: "Template Not Found",
        description: "The selected template could not be found.",
        variant: "destructive"
      });
    }
  };

  const handleLoadRecentQuote = (quoteId: string) => {
    const quote = recentQuotes.find(q => q.id === quoteId);
    if (quote) {
      onLoadQuote(quote);
    } else {
      toast({
        title: "Quote Not Found",
        description: "The selected quote could not be found.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Templates */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Quote Templates
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {templates.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              No templates available
            </div>
          ) : (
            <>
              <Select onValueChange={handleLoadTemplate}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a template to load" />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      <div className="flex flex-col">
                        <span className="font-medium">{template.name}</span>
                        <span className="text-sm text-muted-foreground">
                          {template.template_items?.length || 0} items
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="space-y-2">
                {templates.slice(0, 3).map((template) => (
                  <div key={template.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50">
                    <div className="flex-1">
                      <div className="font-medium">{template.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {template.description}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {template.template_items?.length || 0} items
                        </Badge>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => onLoadTemplate(template)}
                    >
                      Load
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}

          {isAdmin && (
            <Button
              variant="outline"
              onClick={onManageTemplates}
              className="w-full"
            >
              Manage Templates
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Recent Quotes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Recent Quotes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {recentQuotes.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              No recent quotes found
            </div>
          ) : (
            <>
              <Select onValueChange={handleLoadRecentQuote}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a recent quote to load" />
                </SelectTrigger>
                <SelectContent>
                  {recentQuotes.map((quote) => (
                    <SelectItem key={quote.id} value={quote.id}>
                      <div className="flex flex-col">
                        <span className="font-medium">{quote.contact_name}</span>
                        <span className="text-sm text-muted-foreground">
                          {new Date(quote.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="space-y-2">
                {recentQuotes.slice(0, 3).map((quote) => (
                  <div key={quote.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50">
                    <div className="flex-1">
                      <div className="font-medium">{quote.contact_name}</div>
                      <div className="text-sm text-muted-foreground">
                        {quote.contact_email}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {new Date(quote.created_at).toLocaleDateString()}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {quote.quote_data?.length || 0} items
                        </Badge>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => onLoadQuote(quote)}
                    >
                      Load
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};