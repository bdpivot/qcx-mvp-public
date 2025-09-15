import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { generateNDAPDF } from '@/lib/clientPdfGenerator';
import { imageUrlToBase64 } from '@/lib/imageUtils';
import { useToast } from '@/hooks/use-toast';

/**
 * Test component for debugging PDF logo display issues
 */
export function PDFLogoTest() {
  const [logoUrl, setLogoUrl] = useState('/placeholder.svg');
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<any>(null);
  const { toast } = useToast();

  const testLogo = async () => {
    setTesting(true);
    setResults(null);

    try {
      // Test 1: Image accessibility
      console.log('Testing image accessibility...');
      const imageTest = await imageUrlToBase64(logoUrl);
      
      // Test 2: Generate test PDF
      console.log('Generating test PDF...');
      const testNDA = {
        id: 'test-123',
        client_company: 'Test Company',
        client_name: 'Test Client',
        created_at: new Date().toISOString(),
        signed_at: null,
        status: 'draft',
        content: 'This is a test NDA document to verify logo display in PDF generation.',
        profiles: { full_name: 'Test Rep' }
      };

      const pdfResult = await generateNDAPDF(testNDA, 'logo-test.pdf', {
        format: 'letter',
        orientation: 'portrait',
        margin: 20,
        fontFamily: 'Arial, sans-serif',
        fontSize: 12,
        lineHeight: 1.6,
        primaryColor: '#1e40af',
        textColor: '#000000',
        backgroundColor: '#ffffff',
        logoUrl: imageTest.success ? imageTest.base64 : logoUrl,
        logoSize: 80,
        logoPosition: 'center-top',
        showLogo: true,
        headers: {
          quote: { enabled: false, text: '' },
          nda: { enabled: true, text: 'Logo Test Document' },
          orderForm: { enabled: false, text: '' }
        },
        showFooter: true,
        footerText: 'Generated for logo testing',
        showPageNumbers: true,
        showBorder: false,
        contentSpacing: 20,
        sectionSpacing: 30
      });

      setResults({
        imageTest,
        pdfResult,
        logoUrl,
        timestamp: new Date().toISOString()
      });

      if (pdfResult.success) {
        toast({
          title: "Test Successful",
          description: "PDF generated successfully with logo test",
        });
      } else {
        toast({
          title: "Test Failed",
          description: pdfResult.error || "Unknown error occurred",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Logo test error:', error);
      toast({
        title: "Test Error",
        description: error instanceof Error ? error.message : "Test failed",
        variant: "destructive",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>PDF Logo Test Tool</CardTitle>
        <CardDescription>
          Test logo display in PDF generation and diagnose CORS/loading issues
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="logo-url">Logo URL</Label>
          <Input
            id="logo-url"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="Enter logo URL to test..."
          />
        </div>

        <Button onClick={testLogo} disabled={testing} className="w-full">
          {testing ? 'Testing...' : 'Test Logo in PDF'}
        </Button>

        {results && (
          <div className="space-y-4 mt-6">
            <h3 className="font-semibold">Test Results</h3>
            
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-medium">Image Conversion:</span>
                <Badge variant={results.imageTest.success ? 'default' : 'destructive'}>
                  {results.imageTest.success ? 'Success' : 'Failed'}
                </Badge>
              </div>
              
              {results.imageTest.error && (
                <p className="text-sm text-destructive">{results.imageTest.error}</p>
              )}
              
              {results.imageTest.success && (
                <p className="text-sm text-muted-foreground">
                  Image converted to base64 successfully ({Math.round(results.imageTest.base64.length / 1024)}KB)
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-medium">PDF Generation:</span>
                <Badge variant={results.pdfResult.success ? 'default' : 'destructive'}>
                  {results.pdfResult.success ? 'Success' : 'Failed'}
                </Badge>
              </div>
              
              {results.pdfResult.error && (
                <p className="text-sm text-destructive">{results.pdfResult.error}</p>
              )}
              
              {results.pdfResult.success && (
                <p className="text-sm text-muted-foreground">
                  PDF generated successfully ({Math.round(results.pdfResult.blob?.size / 1024)}KB)
                </p>
              )}
            </div>

            <div className="bg-muted p-3 rounded text-xs space-y-1">
              <p><strong>Test URL:</strong> {results.logoUrl}</p>
              <p><strong>Timestamp:</strong> {results.timestamp}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}