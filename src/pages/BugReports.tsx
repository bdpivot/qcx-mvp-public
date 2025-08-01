import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BugReportForm } from '@/components/BugReportForm';
import { BugReportManagement } from '@/components/BugReportManagement';
import { useAuth } from '@/hooks/useAuth';

export default function BugReports() {
  const { isAdmin } = useAuth();

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Bug Reports & Feature Requests</h1>
        <p className="text-muted-foreground mt-2">
          Submit bug reports and feature enhancement requests to help improve the application.
        </p>
      </div>

      <Tabs defaultValue="submit" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="submit">Submit Report</TabsTrigger>
          <TabsTrigger value="manage">View Reports</TabsTrigger>
        </TabsList>
        
        <TabsContent value="submit" className="mt-6">
          <BugReportForm />
        </TabsContent>
        
        <TabsContent value="manage" className="mt-6">
          <BugReportManagement />
        </TabsContent>
      </Tabs>
    </div>
  );
}