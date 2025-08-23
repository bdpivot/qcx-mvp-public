import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Mail, User, Building, Shield, Key } from 'lucide-react';
import { useSecureForm } from '@/hooks/useSecureForm';
import { auditLogger } from '@/lib/auditLogger';

interface CreateUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUserCreated: () => void;
}

interface CreateUserForm {
  email: string;
  fullName: string;
  companyName: string;
  role: string;
  generatePassword: boolean;
  customPassword: string;
}

export function CreateUserDialog({ open, onOpenChange, onUserCreated }: CreateUserDialogProps) {
  const [formData, setFormData] = useState<CreateUserForm>({
    email: '',
    fullName: '',
    companyName: '',
    role: 'customer',
    generatePassword: true,
    customPassword: ''
  });
  
  const [roles, setRoles] = useState<Array<{id: string, name: string, description: string}>>([]);

  const { isSubmitting, submitForm, getFieldError } = useSecureForm({
    formName: 'create_user',
    requiredFields: ['email', 'fullName', 'role'],
    maxSubmissions: 3,
    sanitizeFields: ['fullName', 'companyName']
  });

  // Fetch available roles when dialog opens
  useEffect(() => {
    if (open) {
      fetchRoles();
    }
  }, [open]);

  const fetchRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('roles')
        .select('id, name, description')
        .order('name');

      if (error) throw error;
      setRoles(data || []);
    } catch (error) {
      console.error('Error fetching roles:', error);
    }
  };

  const handleSubmit = async () => {
    const result = await submitForm(formData, async (sanitizedData) => {
      const { error } = await supabase.functions.invoke('invite-user', {
        body: {
          email: sanitizedData.email,
          fullName: sanitizedData.fullName,
          companyName: sanitizedData.companyName || undefined,
          role: sanitizedData.role,
          temporaryPassword: sanitizedData.generatePassword ? undefined : sanitizedData.customPassword
        }
      });

      if (error) throw error;

      await auditLogger.logEvent({
        event_type: 'user_created',
        resource_type: 'users',
        details: {
          email: sanitizedData.email,
          role: sanitizedData.role
        }
      });

      return { success: true };
    });

    if (result) {
      toast.success('User created and invitation sent successfully!');
      onUserCreated();
      onOpenChange(false);
      setFormData({
        email: '',
        fullName: '',
        companyName: '',
        role: 'customer',
        generatePassword: true,
        customPassword: ''
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Create New User
          </DialogTitle>
          <DialogDescription>
            Create a new user account and send them an invitation email with login credentials.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="email" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Email Address
            </Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="user@company.com"
              className="mt-1"
            />
            {getFieldError('email') && (
              <p className="text-sm text-destructive mt-1">{getFieldError('email')}</p>
            )}
          </div>

          <div>
            <Label htmlFor="fullName" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Full Name
            </Label>
            <Input
              id="fullName"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              placeholder="John Doe"
              className="mt-1"
            />
            {getFieldError('fullName') && (
              <p className="text-sm text-destructive mt-1">{getFieldError('fullName')}</p>
            )}
          </div>

          <div>
            <Label htmlFor="companyName" className="flex items-center gap-2">
              <Building className="h-4 w-4" />
              Company Name (Optional)
            </Label>
            <Input
              id="companyName"
              value={formData.companyName}
              onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
              placeholder="Acme Corporation"
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="role" className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Role
            </Label>
            <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value })}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.name}>
                    {role.name} {role.description && `- ${role.description}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {getFieldError('role') && (
              <p className="text-sm text-destructive mt-1">{getFieldError('role')}</p>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="generatePassword"
                checked={formData.generatePassword}
                onCheckedChange={(checked) => setFormData({ ...formData, generatePassword: !!checked })}
              />
              <Label htmlFor="generatePassword" className="flex items-center gap-2 text-sm">
                <Key className="h-4 w-4" />
                Generate secure temporary password
              </Label>
            </div>

            {!formData.generatePassword && (
              <div>
                <Label htmlFor="customPassword">Custom Password</Label>
                <Input
                  id="customPassword"
                  type="password"
                  value={formData.customPassword}
                  onChange={(e) => setFormData({ ...formData, customPassword: e.target.value })}
                  placeholder="Enter custom password"
                  className="mt-1"
                />
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? 'Creating User...' : 'Create & Send Invitation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}