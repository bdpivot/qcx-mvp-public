import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function SimpleQuoteTemplateTest() {
  console.log("SimpleQuoteTemplateTest: Component rendering");
  
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Quote Template Manager Test</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <p>This is a simplified test component to verify routing works.</p>
            <div className="bg-green-100 p-4 rounded">
              <h3 className="font-semibold text-green-800">✅ Success!</h3>
              <p className="text-green-700">If you can see this, routing and component mounting works fine.</p>
            </div>
            <Button onClick={() => console.log("Button clicked!")}>
              Test Button
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}