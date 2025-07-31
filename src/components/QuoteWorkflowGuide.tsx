import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle2, Clock, FileText, Calculator, Send, Eye, Users, ArrowRight, BookOpen, Settings } from 'lucide-react';

const QuoteWorkflowGuide = () => {
  const [currentStep, setCurrentStep] = useState(0);

  const workflowSteps = [
    {
      id: 1,
      title: "Customer Discovery",
      description: "Gather initial requirements and contact information",
      duration: "5-10 minutes",
      icon: <Users className="h-5 w-5" />,
      tasks: [
        "Collect customer contact details (name, email, company)",
        "Understand business size (# of users/devices)",
        "Identify current pain points and requirements",
        "Determine decision timeline and budget range"
      ],
      tips: [
        "Ask about current IT setup and challenges",
        "Understand growth plans for next 12-24 months",
        "Identify key stakeholders in decision process"
      ]
    },
    {
      id: 2,
      title: "Solution Design",
      description: "Select appropriate services and configure pricing",
      duration: "10-15 minutes",
      icon: <Calculator className="h-5 w-5" />,
      tasks: [
        "Open Managed Services Wizard",
        "Enter customer information from step 1",
        "Select contract term (12, 24, 36, or 39 months)",
        "Input user count and infrastructure details",
        "Choose appropriate service levels (Bronze, Silver, Gold, Platinum)"
      ],
      tips: [
        "Bronze: Basic monitoring and support",
        "Silver: Adds patch management and backup monitoring", 
        "Gold: Includes security services and priority support",
        "Platinum: Full white-glove service with dedicated resources",
        "Consider customer maturity level when recommending tiers"
      ]
    },
    {
      id: 3,
      title: "Service Customization",
      description: "Add additional services and customize offerings",
      duration: "5-10 minutes",
      icon: <Settings className="h-5 w-5" />,
      tasks: [
        "Review auto-generated service recommendations",
        "Add custom line items if needed",
        "Adjust quantities based on specific requirements",
        "Apply any available discounts or promotions",
        "Review total pricing and margins"
      ],
      tips: [
        "Most customers need backup solutions",
        "Security services are increasingly important",
        "Consider phased implementation for large environments",
        "Factor in any hardware refresh needs"
      ]
    },
    {
      id: 4,
      title: "Quote Generation",
      description: "Create professional quote document",
      duration: "2-3 minutes",
      icon: <FileText className="h-5 w-5" />,
      tasks: [
        "Review quote summary for accuracy",
        "Generate quote document",
        "Preview document formatting",
        "Download PDF for records",
        "Prepare for customer presentation"
      ],
      tips: [
        "Always review pricing before sending",
        "Ensure all customer details are correct",
        "Save quote in system for tracking"
      ]
    },
    {
      id: 5,
      title: "Customer Presentation",
      description: "Present and discuss the proposal",
      duration: "30-45 minutes",
      icon: <Eye className="h-5 w-5" />,
      tasks: [
        "Schedule presentation meeting",
        "Walk through solution components",
        "Explain value proposition for each service",
        "Address questions and concerns",
        "Discuss implementation timeline"
      ],
      tips: [
        "Focus on business outcomes, not just features",
        "Be prepared to justify pricing",
        "Have alternatives ready for price-sensitive customers",
        "Emphasize ongoing value and support"
      ]
    },
    {
      id: 6,
      title: "Contract Execution",
      description: "Finalize agreement and begin onboarding",
      duration: "Variable",
      icon: <Send className="h-5 w-5" />,
      tasks: [
        "Send quote for e-signature via system",
        "Follow up on pending signatures",
        "Process signed agreements",
        "Schedule kickoff meeting",
        "Begin onboarding process"
      ],
      tips: [
        "Follow up within 24-48 hours if no response",
        "Be ready to address final concerns",
        "Have onboarding timeline ready to share",
        "Coordinate with technical team for implementation"
      ]
    }
  ];

  const bestPractices = [
    {
      category: "Discovery",
      practices: [
        "Always ask about current challenges before proposing solutions",
        "Understand the customer's technical expertise level",
        "Identify compliance requirements (HIPAA, SOX, etc.)",
        "Document everything in CRM system"
      ]
    },
    {
      category: "Pricing Strategy",
      practices: [
        "Start with value-based pricing, not cost-plus",
        "Bundle services for better margins",
        "Consider customer's budget constraints",
        "Always include room for negotiation"
      ]
    },
    {
      category: "Presentation",
      practices: [
        "Tailor presentation to audience (technical vs. business)",
        "Use ROI calculator to demonstrate value",
        "Bring case studies from similar customers",
        "Have references ready if requested"
      ]
    }
  ];

  const commonObjections = [
    {
      objection: "\"Your pricing is too high\"",
      response: "Focus on value delivered rather than just cost. Break down the cost per user per day to show true value. Offer alternative service levels or phased implementation."
    },
    {
      objection: "\"We already have an IT person\"",
      response: "Position as augmentation, not replacement. Emphasize 24/7 monitoring, specialized expertise, and allowing their IT person to focus on strategic initiatives."
    },
    {
      objection: "\"We need to think about it\"",
      response: "Understand specific concerns. Offer trial period or phased approach. Provide references and case studies. Set specific follow-up timeline."
    },
    {
      objection: "\"We don't need all these services\"",
      response: "Explain how services work together for comprehensive protection. Show what happens when pieces are missing. Offer to start with core services and expand."
    }
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Quote Workflow Guide
          </CardTitle>
          <CardDescription>
            Complete step-by-step process for creating and closing managed services quotes
          </CardDescription>
        </CardHeader>
      </Card>

      <Tabs defaultValue="workflow" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="workflow">Workflow Steps</TabsTrigger>
          <TabsTrigger value="best-practices">Best Practices</TabsTrigger>
          <TabsTrigger value="objections">Common Objections</TabsTrigger>
        </TabsList>

        <TabsContent value="workflow" className="space-y-4">
          <div className="grid gap-4">
            {workflowSteps.map((step, index) => (
              <Card key={step.id} className={`transition-all ${currentStep === index ? 'ring-2 ring-primary' : ''}`}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        {step.icon}
                      </div>
                      <div>
                        <CardTitle className="text-lg">
                          Step {step.id}: {step.title}
                        </CardTitle>
                        <CardDescription>{step.description}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {step.duration}
                      </Badge>
                      <Button
                        variant={currentStep === index ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentStep(index)}
                      >
                        {currentStep === index ? <CheckCircle2 className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-2">Required Tasks:</h4>
                    <ul className="space-y-1">
                      {step.tasks.map((task, taskIndex) => (
                        <li key={taskIndex} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                          {task}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-medium mb-2">Pro Tips:</h4>
                    <ul className="space-y-1">
                      {step.tips.map((tip, tipIndex) => (
                        <li key={tipIndex} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <AlertCircle className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="best-practices" className="space-y-4">
          {bestPractices.map((section, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle>{section.category} Best Practices</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {section.practices.map((practice, practiceIndex) => (
                    <li key={practiceIndex} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{practice}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="objections" className="space-y-4">
          {commonObjections.map((item, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle className="text-lg flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
                  {item.objection}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{item.response}</p>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default QuoteWorkflowGuide;