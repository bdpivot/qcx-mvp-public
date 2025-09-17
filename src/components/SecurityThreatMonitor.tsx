import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Shield, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface SecurityThreat {
  threat_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  user_id: string | null;
  event_count: number;
  last_occurrence: string;
  details: any;
}

export function SecurityThreatMonitor() {
  const { isAdmin } = useAuth();
  const [threats, setThreats] = useState<SecurityThreat[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchThreats = async () => {
    if (!isAdmin) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('detect_security_threats');
      
      if (error) throw error;
      setThreats(data || []);
    } catch (error: any) {
      console.error('Error fetching security threats:', error);
      toast.error('Failed to fetch security threats');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThreats();
    // Auto-refresh every 5 minutes
    const interval = setInterval(fetchThreats, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-6">
          <div className="text-center">
            <Shield className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-muted-foreground">Admin access required</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'secondary';
      case 'low': return 'outline';
      default: return 'outline';
    }
  };

  const getThreatIcon = (threatType: string) => {
    switch (threatType) {
      case 'multiple_failed_logins':
      case 'unauthorized_role_attempts':
      case 'excessive_data_access':
        return <AlertTriangle className="h-4 w-4" />;
      default:
        return <Shield className="h-4 w-4" />;
    }
  };

  const getThreatTitle = (threatType: string) => {
    switch (threatType) {
      case 'multiple_failed_logins': return 'Multiple Failed Logins';
      case 'unauthorized_role_attempts': return 'Unauthorized Role Attempts';
      case 'excessive_data_access': return 'Excessive Data Access';
      default: return threatType.replace(/_/g, ' ').toUpperCase();
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Security Threat Monitor
            </CardTitle>
            <CardDescription>
              Real-time security threat detection and monitoring
            </CardDescription>
          </div>
          <Button 
            onClick={fetchThreats} 
            disabled={loading}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {threats.length === 0 ? (
          <div className="text-center py-6">
            <Shield className="h-8 w-8 mx-auto mb-2 text-green-600" />
            <p className="text-sm text-muted-foreground">
              No security threats detected
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {threats.map((threat, index) => (
              <div 
                key={index}
                className="flex items-start gap-3 p-3 border rounded-lg"
              >
                <div className="mt-1">
                  {getThreatIcon(threat.threat_type)}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-medium">
                      {getThreatTitle(threat.threat_type)}
                    </h4>
                    <Badge variant={getSeverityColor(threat.severity) as any}>
                      {threat.severity.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {threat.event_count} events detected
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Last: {new Date(threat.last_occurrence).toLocaleString()}
                  </p>
                  {threat.details && (
                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground">
                        View details
                      </summary>
                      <pre className="mt-1 p-2 bg-muted rounded text-xs overflow-auto">
                        {JSON.stringify(threat.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}