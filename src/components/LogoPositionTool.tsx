import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ImageIcon, Move, RotateCcw } from 'lucide-react';

interface LogoPositionToolProps {
  logoUrl?: string;
  logoSize: number;
  logoPosition: string;
  onLogoSizeChange: (size: number) => void;
  onLogoPositionChange: (position: string) => void;
  onLogoUpload?: (file: File) => void;
}

export function LogoPositionTool({
  logoUrl,
  logoSize,
  logoPosition,
  onLogoSizeChange,
  onLogoPositionChange,
  onLogoUpload
}: LogoPositionToolProps) {
  const [draggedPosition, setDraggedPosition] = useState<string | null>(null);

  const positionOptions = [
    { value: 'left-top', label: 'Top Left', coords: { x: 0, y: 0 } },
    { value: 'center-top', label: 'Top Center', coords: { x: 50, y: 0 } },
    { value: 'right-top', label: 'Top Right', coords: { x: 100, y: 0 } },
    { value: 'left-bottom', label: 'Bottom Left', coords: { x: 0, y: 100 } },
    { value: 'center-bottom', label: 'Bottom Center', coords: { x: 50, y: 100 } },
    { value: 'right-bottom', label: 'Bottom Right', coords: { x: 100, y: 100 } }
  ];

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onLogoUpload) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file (PNG, JPG, or SVG)');
        return;
      }
      
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert('File size must be less than 5MB');
        return;
      }
      
      onLogoUpload(file);
    }
  };

  const getPositionStyle = (position: string) => {
    const option = positionOptions.find(opt => opt.value === position);
    if (!option) return { left: '50%', top: '0%' };
    
    return {
      left: `${option.coords.x}%`,
      top: `${option.coords.y}%`,
      transform: option.coords.x === 50 ? 'translateX(-50%)' : 'none'
    };
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
            <Move className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <CardTitle>Logo Position & Sizing</CardTitle>
            <p className="text-sm text-muted-foreground">
              Position your logo anywhere on the document
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Logo Upload */}
        <div className="space-y-3">
          <Label>Upload Logo</Label>
          <div className="flex items-center gap-3">
            <Input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="flex-1"
            />
            {logoUrl && (
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 border rounded-lg overflow-hidden bg-muted">
                  <img 
                    src={logoUrl} 
                    alt="Current logo" 
                    className="w-full h-full object-contain"
                  />
                </div>
                <Badge variant="secondary">Current</Badge>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Supported: PNG, JPG, SVG • Max size: 5MB • Auto-resized to fit
          </p>
        </div>

        {/* Visual Position Selector */}
        <div className="space-y-3">
          <Label>Logo Position</Label>
          <div className="relative w-full h-32 border-2 border-dashed border-muted-foreground/30 rounded-lg bg-muted/20">
            {/* Document preview */}
            <div className="absolute inset-2 bg-white border rounded shadow-sm">
              <div className="p-2 text-xs text-muted-foreground">Document Preview</div>
              
              {/* Position indicators */}
              {positionOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => onLogoPositionChange(option.value)}
                  className={`absolute w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                    logoPosition === option.value
                      ? 'bg-primary border-primary text-primary-foreground scale-110'
                      : 'bg-background border-muted-foreground/40 hover:border-primary hover:scale-105'
                  }`}
                  style={{
                    left: `${option.coords.x}%`,
                    top: `${option.coords.y}%`,
                    transform: `translate(-50%, -50%) ${logoPosition === option.value ? 'scale(1.1)' : ''}`
                  }}
                  title={option.label}
                >
                  {logoPosition === option.value && (
                    <ImageIcon className="w-3 h-3" />
                  )}
                </button>
              ))}
              
              {/* Current logo position preview */}
              {logoUrl && (
                <div
                  className="absolute transition-all duration-200"
                  style={getPositionStyle(logoPosition)}
                >
                  <div 
                    className="bg-primary/10 border border-primary/30 rounded p-1"
                    style={{ 
                      width: `${Math.min(logoSize / 4, 24)}px`, 
                      height: `${Math.min(logoSize / 4, 24)}px` 
                    }}
                  >
                    <img 
                      src={logoUrl} 
                      alt="Logo preview" 
                      className="w-full h-full object-contain opacity-60"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Position Dropdown */}
        <div className="space-y-3">
          <Label>Position Select</Label>
          <Select value={logoPosition} onValueChange={onLogoPositionChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {positionOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Logo Size */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Logo Size</Label>
            <Badge variant="outline">{logoSize}px</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onLogoSizeChange(Math.max(20, logoSize - 10))}
              disabled={logoSize <= 20}
            >
              -10px
            </Button>
            <Input
              type="range"
              min="20"
              max="200"
              step="5"
              value={logoSize}
              onChange={(e) => onLogoSizeChange(parseInt(e.target.value))}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => onLogoSizeChange(Math.min(200, logoSize + 10))}
              disabled={logoSize >= 200}
            >
              +10px
            </Button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[40, 60, 80, 120].map((size) => (
              <Button
                key={size}
                variant={logoSize === size ? "default" : "outline"}
                size="sm"
                onClick={() => onLogoSizeChange(size)}
              >
                {size}px
              </Button>
            ))}
          </div>
        </div>

        {/* Reset Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            onLogoSizeChange(60);
            onLogoPositionChange('center-top');
          }}
          className="w-full"
        >
          <RotateCcw className="w-4 h-4 mr-2" />
          Reset to Defaults
        </Button>
      </CardContent>
    </Card>
  );
}