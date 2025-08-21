import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { FileSignature, ArrowLeft, Plus, Eye, Send, ExternalLink } from "lucide-react";

export default function NDAList() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [ndas, setNdas] = useState<any[]>([]);

  useEffect(() => {
    fetchNDAs();
  }, []);

  const fetchNDAs = async () => {
    try {
      const { data, error } = await supabase
        .from('ndas')
        .select(`
          *,
          legal_templates(name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setNdas(data || []);
    } catch (error) {
      console.error('Error fetching NDAs:', error);
      toast({
        title: "Error",
        description: "Failed to load NDAs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-green-500';
      case 'sent': return 'bg-blue-500';
      case 'expired': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getESignStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-green-500';
      case 'sent': return 'bg-blue-500';
      case 'failed': case 'expired': return 'bg-red-500';
      default: return 'bg-yellow-500';
    }
  };

  if (loading) {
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
                  <FileSignature className="h-4 w-4 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">NDAs</h1>
                  <p className="text-sm text-muted-foreground">Manage your Non-Disclosure Agreements</p>
                </div>
              </div>
            </div>
            <Button asChild>
              <Link to="/nda/new">
                <Plus className="h-4 w-4 mr-2" />
                New NDA
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {ndas.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <FileSignature className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No NDAs Created</h3>
              <p className="text-muted-foreground mb-4">
                Create your first NDA to start the discovery process with clients
              </p>
              <Button asChild>
                <Link to="/nda/new">
                  <Plus className="h-4 w-4 mr-2" />
                  Create NDA
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {ndas.map((nda) => (
              <Card key={nda.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-lg">{nda.client_name}</h3>
                        <Badge className={`${getStatusColor(nda.status)} text-white`}>
                          {nda.status}
                        </Badge>
                        <Badge className={`${getESignStatusColor(nda.esign_status)} text-white`}>
                          {nda.esign_status}
                        </Badge>
                      </div>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        <p><span className="font-medium">Email:</span> {nda.client_email}</p>
                        {nda.client_company && (
                          <p><span className="font-medium">Company:</span> {nda.client_company}</p>
                        )}
                        <p><span className="font-medium">Template:</span> {nda.legal_templates?.name}</p>
                        <p><span className="font-medium">Created:</span> {new Date(nda.created_at).toLocaleDateString()}</p>
                        {nda.expires_at && (
                          <p><span className="font-medium">Expires:</span> {new Date(nda.expires_at).toLocaleDateString()}</p>
                        )}
                        {nda.signed_at && (
                          <p><span className="font-medium">Signed:</span> {new Date(nda.signed_at).toLocaleDateString()}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/nda/${nda.id}`}>
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </Link>
                      </Button>
                      {nda.status === 'signed' && (
                        <Button variant="outline" size="sm" asChild>
                          <a href={`/customer/nda/${nda.id}`} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4 mr-2" />
                            Customer View
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}