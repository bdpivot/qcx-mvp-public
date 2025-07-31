import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, formatPercentage } from '@/lib/formatters';
import { Calculator, TrendingUp, TrendingDown, Target, Zap, AlertTriangle } from 'lucide-react';

interface ScenarioConfig {
  baseUsers: number;
  baseCostPerUser: number;
  basePricePerUser: number;
  omlMultiplier: number; // Operational Maturity Level multiplier
  scalingDiscount: number;
  competitionFactor: number;
}

interface ScenarioResult {
  users: number;
  totalCost: number;
  totalPrice: number;
  margin: number;
  marginPercent: number;
  effectivePricePerUser: number;
  omlAdjustedPrice: number;
  competitivePosition: string;
}

const WhatIfScenarioBuilder = () => {
  const [config, setConfig] = useState<ScenarioConfig>({
    baseUsers: 25,
    baseCostPerUser: 75,
    basePricePerUser: 125,
    omlMultiplier: 1.0,
    scalingDiscount: 0,
    competitionFactor: 1.0
  });

  const [scenarios, setScenarios] = useState<ScenarioResult[]>([]);

  // OML Level definitions
  const omlLevels = [
    { level: 1, multiplier: 0.8, description: "Low maturity - requires more hands-on support" },
    { level: 2, multiplier: 0.9, description: "Basic maturity - some manual processes" },
    { level: 3, multiplier: 1.0, description: "Standard maturity - baseline pricing" },
    { level: 4, multiplier: 1.1, description: "High maturity - efficient operations" },
    { level: 5, multiplier: 1.2, description: "Very high maturity - highly automated" }
  ];

  const calculateScenario = (userCount: number, scenarioConfig: ScenarioConfig): ScenarioResult => {
    const { baseCostPerUser, basePricePerUser, omlMultiplier, scalingDiscount, competitionFactor } = scenarioConfig;
    
    // Apply scaling discount for larger deals
    const scalingDiscountPercent = userCount > 50 ? scalingDiscount : 0;
    
    // Calculate costs and pricing
    const totalCost = userCount * baseCostPerUser;
    const basePrice = userCount * basePricePerUser;
    
    // Apply OML adjustment
    const omlAdjustedPrice = basePrice * omlMultiplier;
    
    // Apply scaling discount
    const scalingAdjustedPrice = omlAdjustedPrice * (1 - scalingDiscountPercent / 100);
    
    // Apply competition factor
    const finalPrice = scalingAdjustedPrice * competitionFactor;
    
    const margin = finalPrice - totalCost;
    const marginPercent = (margin / finalPrice) * 100;
    const effectivePricePerUser = finalPrice / userCount;
    
    // Determine competitive position
    let competitivePosition = "Competitive";
    if (marginPercent < 20) competitivePosition = "Aggressive";
    else if (marginPercent > 45) competitivePosition = "Premium";
    else if (marginPercent > 35) competitivePosition = "Strong";
    
    return {
      users: userCount,
      totalCost,
      totalPrice: finalPrice,
      margin,
      marginPercent,
      effectivePricePerUser,
      omlAdjustedPrice,
      competitivePosition
    };
  };

  const generateScenarios = () => {
    const userCounts = [10, 25, 50, 75, 100, 150, 200];
    const newScenarios = userCounts.map(userCount => 
      calculateScenario(userCount, config)
    );
    setScenarios(newScenarios);
  };

  useEffect(() => {
    generateScenarios();
  }, [config]);

  const getOMLLevel = (multiplier: number) => {
    return omlLevels.find(level => Math.abs(level.multiplier - multiplier) < 0.05) || omlLevels[2];
  };

  const getMarginColor = (marginPercent: number) => {
    if (marginPercent < 20) return "text-red-600";
    if (marginPercent > 40) return "text-green-600";
    return "text-blue-600";
  };

  const getCompetitiveColor = (position: string) => {
    switch (position) {
      case "Aggressive": return "bg-red-100 text-red-800";
      case "Competitive": return "bg-blue-100 text-blue-800";
      case "Strong": return "bg-green-100 text-green-800";
      case "Premium": return "bg-purple-100 text-purple-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            What-If Scenario Builder
          </CardTitle>
          <CardDescription>
            Test different pricing scenarios with OML adjustments and scaling factors
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Configuration Panel */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="baseUsers">Base User Count</Label>
              <Input
                id="baseUsers"
                type="number"
                value={config.baseUsers}
                onChange={(e) => setConfig({...config, baseUsers: parseInt(e.target.value) || 0})}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="baseCost">Cost Per User/Month ($)</Label>
              <Input
                id="baseCost"
                type="number"
                step="0.01"
                value={config.baseCostPerUser}
                onChange={(e) => setConfig({...config, baseCostPerUser: parseFloat(e.target.value) || 0})}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="basePrice">Base Price Per User/Month ($)</Label>
              <Input
                id="basePrice"
                type="number"
                step="0.01"
                value={config.basePricePerUser}
                onChange={(e) => setConfig({...config, basePricePerUser: parseFloat(e.target.value) || 0})}
                className="mt-1"
              />
            </div>
          </div>

          {/* OML Multiplier */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="flex items-center gap-2">
                <Zap className="h-4 w-4" />
                Operational Maturity Level (OML) Multiplier
              </Label>
              <Badge variant="outline">
                Level {getOMLLevel(config.omlMultiplier).level}
              </Badge>
            </div>
            <Slider
              value={[config.omlMultiplier]}
              onValueChange={(value) => setConfig({...config, omlMultiplier: value[0]})}
              min={0.8}
              max={1.2}
              step={0.1}
              className="mt-2"
            />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>0.8x (Low Maturity)</span>
              <span>1.0x (Standard)</span>
              <span>1.2x (High Maturity)</span>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              {getOMLLevel(config.omlMultiplier).description}
            </p>
          </div>

          {/* Other Factors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4" />
                Scaling Discount (% for 50+ users)
              </Label>
              <Slider
                value={[config.scalingDiscount]}
                onValueChange={(value) => setConfig({...config, scalingDiscount: value[0]})}
                min={0}
                max={15}
                step={1}
                className="mt-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>0%</span>
                <span>{config.scalingDiscount}%</span>
                <span>15%</span>
              </div>
            </div>
            <div>
              <Label className="flex items-center gap-2">
                <Target className="h-4 w-4" />
                Competition Factor
              </Label>
              <Slider
                value={[config.competitionFactor]}
                onValueChange={(value) => setConfig({...config, competitionFactor: value[0]})}
                min={0.8}
                max={1.2}
                step={0.05}
                className="mt-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>0.8x (Aggressive)</span>
                <span>{config.competitionFactor.toFixed(2)}x</span>
                <span>1.2x (Premium)</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Scenario Results */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Scenario Analysis Results
          </CardTitle>
          <CardDescription>
            Compare margins and pricing across different user counts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Users</TableHead>
                  <TableHead>Total Cost</TableHead>
                  <TableHead>Total Price</TableHead>
                  <TableHead>Margin $</TableHead>
                  <TableHead>Margin %</TableHead>
                  <TableHead>Price/User</TableHead>
                  <TableHead>Position</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scenarios.map((scenario, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">{scenario.users}</TableCell>
                    <TableCell>{formatCurrency(scenario.totalCost)}</TableCell>
                    <TableCell>{formatCurrency(scenario.totalPrice)}</TableCell>
                    <TableCell className={getMarginColor(scenario.marginPercent)}>
                      {formatCurrency(scenario.margin)}
                    </TableCell>
                    <TableCell className={getMarginColor(scenario.marginPercent)}>
                      {formatPercentage(scenario.marginPercent)}
                    </TableCell>
                    <TableCell>{formatCurrency(scenario.effectivePricePerUser)}</TableCell>
                    <TableCell>
                      <Badge className={getCompetitiveColor(scenario.competitivePosition)}>
                        {scenario.competitivePosition}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Summary Insights */}
          <div className="mt-6 p-4 bg-muted rounded-lg">
            <h4 className="font-medium mb-2 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Key Insights
            </h4>
            <ul className="text-sm space-y-1 text-muted-foreground">
              <li>• OML Level {getOMLLevel(config.omlMultiplier).level} pricing strategy applied</li>
              <li>• Scaling discount of {config.scalingDiscount}% kicks in at 50+ users</li>
              <li>• Competition factor of {config.competitionFactor}x adjusts market positioning</li>
              <li>• Target margin range: 25-40% for optimal competitiveness</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default WhatIfScenarioBuilder;
