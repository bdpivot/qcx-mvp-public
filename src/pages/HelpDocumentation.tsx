import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Shield, 
  FileText, 
  Download, 
  ExternalLink, 
  Settings, 
  CheckCircle, 
  AlertTriangle,
  Chrome,
  Globe
} from 'lucide-react';

export default function HelpDocumentation() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">📚 Help & Documentation</h1>
          <p className="text-lg text-gray-600">Everything you need to know about using the NDA Portal</p>
        </div>

        <Tabs defaultValue="browser-compatibility" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="browser-compatibility">Browser Setup</TabsTrigger>
            <TabsTrigger value="features">Features Guide</TabsTrigger>
            <TabsTrigger value="troubleshooting">Troubleshooting</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>

          {/* Browser Compatibility Tab */}
          <TabsContent value="browser-compatibility">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    Browser Compatibility & Setup
                  </CardTitle>
                  <CardDescription>
                    Configure your browser for the best PDF viewing experience
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Alert className="border-blue-200 bg-blue-50">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Important:</strong> Some browsers block PDF viewers by default for security. 
                      Follow the instructions below to enable PDF viewing or use the download option.
                    </AlertDescription>
                  </Alert>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Brave Browser */}
                    <Card className="border-orange-200">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                            <Shield className="w-4 h-4 text-orange-600" />
                          </div>
                          Brave Browser
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <Badge variant="secondary">Most Common Issue</Badge>
                        <ol className="text-sm space-y-1 list-decimal list-inside">
                          <li>Look for the Brave shield icon in the address bar</li>
                          <li>Click the shield icon</li>
                          <li>Select "Allow all" or "Turn off shields"</li>
                          <li>Refresh the page</li>
                          <li>Try viewing the PDF again</li>
                        </ol>
                      </CardContent>
                    </Card>

                    {/* Firefox */}
                    <Card className="border-blue-200">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Globe className="w-8 h-8 text-blue-600" />
                          Firefox
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <Badge variant="outline">Enhanced Protection</Badge>
                        <ol className="text-sm space-y-1 list-decimal list-inside">
                          <li>Look for the shield icon in the address bar</li>
                          <li>Click "Turn off blocking for this site"</li>
                          <li>Refresh the page</li>
                          <li>Alternatively: Firefox → Preferences → Privacy & Security</li>
                          <li>Set "Enhanced Tracking Protection" to Standard</li>
                        </ol>
                      </CardContent>
                    </Card>

                    {/* Chrome/Safari */}
                    <Card className="border-green-200">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Chrome className="w-8 h-8 text-green-600" />
                          Chrome/Safari
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <Badge className="bg-green-100 text-green-800">Usually Works</Badge>
                        <div className="text-sm space-y-1">
                          <p>✅ PDF viewing typically works out of the box</p>
                          <p>If issues occur:</p>
                          <ul className="list-disc list-inside ml-2 space-y-1">
                            <li>Clear browser cache</li>
                            <li>Disable ad blockers temporarily</li>
                            <li>Check site permissions</li>
                          </ul>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Features Guide Tab */}
          <TabsContent value="features">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    Available Features
                  </CardTitle>
                  <CardDescription>
                    Complete guide to all NDA Portal features
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* PDF Viewing */}
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h3 className="font-semibold text-lg mb-2">📄 PDF Viewing</h3>
                    <ul className="space-y-2 text-sm">
                      <li><strong>View PDF:</strong> Click to open PDFs in a popup viewer with zoom and navigation controls</li>
                      <li><strong>Download PDF:</strong> Save documents to your device for offline access</li>
                      <li><strong>Open in New Tab:</strong> View PDFs in a separate browser tab</li>
                      <li><strong>Browser Fallbacks:</strong> Automatic alternatives when browsers block PDF viewing</li>
                    </ul>
                  </div>

                  {/* Secure Access */}
                  <div className="border-l-4 border-green-500 pl-4">
                    <h3 className="font-semibold text-lg mb-2">🔒 Secure Access</h3>
                    <ul className="space-y-2 text-sm">
                      <li><strong>Token-based Links:</strong> Secure, time-limited access to NDAs via email</li>
                      <li><strong>Access Tracking:</strong> Monitor when and how often documents are accessed</li>
                      <li><strong>Expiration Dates:</strong> Automatic link expiration for enhanced security</li>
                      <li><strong>Role-based Access:</strong> Different permissions for admins, reps, and customers</li>
                    </ul>
                  </div>

                  {/* Document Management */}
                  <div className="border-l-4 border-purple-500 pl-4">
                    <h3 className="font-semibold text-lg mb-2">📋 Document Management</h3>
                    <ul className="space-y-2 text-sm">
                      <li><strong>Template System:</strong> Create reusable NDA templates</li>
                      <li><strong>Status Tracking:</strong> Monitor draft, sent, and signed status</li>
                      <li><strong>Email Integration:</strong> Automatic email notifications to clients</li>
                      <li><strong>Digital Signatures:</strong> Integration with e-signature platforms</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Troubleshooting Tab */}
          <TabsContent value="troubleshooting">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="w-5 h-5" />
                    Common Issues & Solutions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* PDF Issues */}
                  <div className="border rounded-lg p-4 bg-red-50 border-red-200">
                    <h3 className="font-semibold flex items-center gap-2 mb-3">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      PDF Viewer Shows Error or Blank Page
                    </h3>
                    <div className="space-y-2 text-sm">
                      <p><strong>Symptoms:</strong> PDF viewer shows error message, blank page, or downloads instead of viewing</p>
                      <p><strong>Solutions:</strong></p>
                      <ul className="list-disc list-inside ml-4 space-y-1">
                        <li>Follow browser setup instructions above</li>
                        <li>Try "Open in New Tab" button</li>
                        <li>Use "Download" button as fallback</li>
                        <li>Disable ad blockers temporarily</li>
                        <li>Clear browser cache and cookies</li>
                      </ul>
                    </div>
                  </div>

                  {/* Access Issues */}
                  <div className="border rounded-lg p-4 bg-orange-50 border-orange-200">
                    <h3 className="font-semibold flex items-center gap-2 mb-3">
                      <Shield className="w-4 h-4 text-orange-600" />
                      "Access Denied" or "NDA Not Found"
                    </h3>
                    <div className="space-y-2 text-sm">
                      <p><strong>Symptoms:</strong> Error messages when trying to access documents</p>
                      <p><strong>Solutions:</strong></p>
                      <ul className="list-disc list-inside ml-4 space-y-1">
                        <li>Check if the access link has expired</li>
                        <li>Ensure you're using the exact link from the email</li>
                        <li>Contact the sender for a new access link</li>
                        <li>Clear browser cookies and try again</li>
                      </ul>
                    </div>
                  </div>

                  {/* Performance Issues */}
                  <div className="border rounded-lg p-4 bg-blue-50 border-blue-200">
                    <h3 className="font-semibold flex items-center gap-2 mb-3">
                      <Settings className="w-4 h-4 text-blue-600" />
                      Slow Loading or Performance Issues
                    </h3>
                    <div className="space-y-2 text-sm">
                      <p><strong>Symptoms:</strong> Pages load slowly, timeouts, or general sluggishness</p>
                      <p><strong>Solutions:</strong></p>
                      <ul className="list-disc list-inside ml-4 space-y-1">
                        <li>Check your internet connection</li>
                        <li>Try refreshing the page</li>
                        <li>Use a different browser</li>
                        <li>Close other browser tabs</li>
                        <li>Contact support if issues persist</li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    Security Features & Best Practices
                  </CardTitle>
                  <CardDescription>
                    Understanding how your documents are protected
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Security Features */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <h3 className="font-semibold text-lg">🔒 Built-in Security</h3>
                      <ul className="space-y-2 text-sm">
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <span>Encrypted data transmission (HTTPS)</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <span>Time-limited access tokens</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <span>Access logging and monitoring</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <span>Role-based permissions</span>
                        </li>
                      </ul>
                    </div>

                    <div className="space-y-3">
                      <h3 className="font-semibold text-lg">👤 User Best Practices</h3>
                      <ul className="space-y-2 text-sm">
                        <li className="flex items-start gap-2">
                          <Shield className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span>Don't share access links with others</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Shield className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span>Use secure networks (avoid public WiFi)</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Shield className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span>Keep browsers updated</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Shield className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span>Report suspicious activity</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <Alert className="border-green-200 bg-green-50">
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Privacy Protection:</strong> Your browser's security features (like Brave's shields) 
                      actually help protect your privacy. The PDF viewer provides fallback options when these 
                      security measures block certain content.
                    </AlertDescription>
                  </Alert>

                  {/* Contact Information */}
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-2">📞 Need Additional Help?</h3>
                    <p className="text-sm text-gray-600">
                      If you continue to experience issues or have security concerns, 
                      please contact your system administrator or the person who sent you the NDA link.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}