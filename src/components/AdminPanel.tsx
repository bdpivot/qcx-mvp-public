import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "./ui/badge";
import { CompanySettingsForm } from "./CompanySettingsForm";

export function AdminPanel() {
  const { isAdmin, profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const createSampleUsers = async () => {
    setLoading(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('create-sample-users');
      
      if (error) {
        throw error;
      }

      toast({
        title: "Sample Users Created",
        description: `Created sample accounts. Check the results for details.`,
      });

      console.log('Sample users creation results:', data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create sample users: " + error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p>You need admin privileges to access this panel.</p>
            <div className="mt-2">
              <Badge variant="outline">Current Role: {profile?.role}</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <CompanySettingsForm />
      

      <Card>
        <CardHeader>
          <CardTitle>Current User Info</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div><strong>Name:</strong> {profile?.full_name}</div>
            <div><strong>Email:</strong> {profile?.email}</div>
            <div><strong>Role:</strong> <Badge>{profile?.role}</Badge></div>
            <div><strong>Company:</strong> {profile?.company_name}</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}