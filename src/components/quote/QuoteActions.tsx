import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Download, Send, Eye, Settings, RefreshCw, FileText, Building } from 'lucide-react';

interface QuoteActionsProps {
  hasItems: boolean;
  customerName: string;
  customerEmail: string;
  onGeneratePDF: (type: 'order' | 'addendum') => void;
  onPreview: () => void;
  onSendForSignature: () => void;
  onReset: () => void;
  onShowAdminSettings: () => void;
  onShowProductPricing: () => void;
  isAdmin: boolean;
  isManager: boolean;
  signwellEnabled: boolean;
}

export const QuoteActions: React.FC<QuoteActionsProps> = ({
  hasItems,
  customerName,
  customerEmail,
  onGeneratePDF,
  onPreview,
  onSendForSignature,
  onReset,
  onShowAdminSettings,
  onShowProductPricing,
  isAdmin,
  isManager,
  signwellEnabled
}) => {
  const canSendForSignature = hasItems && customerName && customerEmail && signwellEnabled;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Quote Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Primary Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button
            onClick={onPreview}
            disabled={!hasItems}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Eye className="h-4 w-4" />
            Preview Quote
          </Button>

          <Button
            onClick={() => onGeneratePDF('order')}
            disabled={!hasItems}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
        </div>

        {/* Secondary Actions */}
        <div className="space-y-2">
          <Button
            onClick={() => onGeneratePDF('addendum')}
            disabled={!hasItems}
            variant="outline"
            className="w-full flex items-center gap-2"
          >
            <Building className="h-4 w-4" />
            MS Addendum PDF
          </Button>

          {signwellEnabled && (
            <Button
              onClick={onSendForSignature}
              disabled={!canSendForSignature}
              variant="outline"
              className="w-full flex items-center gap-2"
            >
              <Send className="h-4 w-4" />
              Send for Signature
            </Button>
          )}

          {!signwellEnabled && (isAdmin || isManager) && (
            <div className="text-sm text-muted-foreground p-2 bg-muted rounded">
              Enable Signwell in admin settings to send quotes for signature
            </div>
          )}
        </div>

        <Separator />

        {/* Utility Actions */}
        <div className="space-y-2">
          <Button
            onClick={onReset}
            variant="outline"
            className="w-full flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Reset Quote
          </Button>
        </div>

        {/* Admin Actions */}
        {(isAdmin || isManager) && (
          <>
            <Separator />
            <div className="space-y-2">
              <div className="text-sm font-medium text-muted-foreground">
                Management
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onShowAdminSettings}
                  className="flex items-center gap-2 justify-start"
                >
                  <Settings className="h-4 w-4" />
                  Settings
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onShowProductPricing}
                  className="flex items-center gap-2 justify-start"
                >
                  <Building className="h-4 w-4" />
                  Products
                </Button>
              </div>
            </div>
          </>
        )}

        {/* Help Text */}
        {!hasItems && (
          <div className="text-sm text-muted-foreground p-3 bg-muted/50 rounded">
            Add items to your quote to enable PDF generation and other actions.
          </div>
        )}

        {hasItems && (!customerName || !customerEmail) && signwellEnabled && (
          <div className="text-sm text-muted-foreground p-3 bg-muted/50 rounded">
            Enter customer name and email to enable signature sending.
          </div>
        )}
      </CardContent>
    </Card>
  );
};