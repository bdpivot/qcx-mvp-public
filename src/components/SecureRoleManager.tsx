import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Shield, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'rep' | 'customer' | 'manager';
  company_name: string | null;
}

interface SecureRoleManagerProps {
  user: Profile;
  onRoleUpdate: () => void;
}

export function SecureRoleManager({ user, onRoleUpdate }: SecureRoleManagerProps) {
  const { isAdmin } = useAuth();
  const [isUpdating, setIsUpdating] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [newRole, setNewRole] = useState<string>(user.role);
  const [changeReason, setChangeReason] = useState('');

  const handleRoleChange = async () => {
    if (!isAdmin || !changeReason.trim()) {
      toast.error('Admin access and change reason required');
      return;
    }

    setIsUpdating(true);
    try {
      const { data, error } = await supabase.rpc('admin_update_user_role', {
        target_user_id: user.user_id,
        new_role: newRole as any,
        change_reason: changeReason
      });

      if (error) throw error;

      toast.success(`Role updated successfully: ${user.email} is now ${newRole}`);
      onRoleUpdate();
      setShowConfirmDialog(false);
      setChangeReason('');
    } catch (error: any) {
      console.error('Error updating role:', error);
      toast.error(error.message || 'Failed to update role');
    } finally {
      setIsUpdating(false);
    }
  };

  const confirmRoleChange = () => {
    if (newRole === user.role) {
      toast.info('No change detected');
      return;
    }
    setShowConfirmDialog(true);
  };

  if (!isAdmin) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Shield className="h-4 w-4" />
        Role: {user.role}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="role-select">Role</Label>
          <Shield className="h-4 w-4 text-primary" />
        </div>
        <Select value={newRole} onValueChange={setNewRole}>
          <SelectTrigger id="role-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="customer">Customer</SelectItem>
            <SelectItem value="rep">Rep</SelectItem>
            <SelectItem value="manager">Manager</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
        
        <div className="space-y-2">
          <Label htmlFor="change-reason">Change Reason *</Label>
          <Textarea
            id="change-reason"
            placeholder="Please provide a reason for this role change..."
            value={changeReason}
            onChange={(e) => setChangeReason(e.target.value)}
            className="min-h-[60px]"
          />
        </div>

        <Button
          onClick={confirmRoleChange}
          disabled={isUpdating || !changeReason.trim() || newRole === user.role}
          className="w-full"
        >
          {isUpdating ? 'Updating...' : 'Update Role'}
        </Button>
      </div>

      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
              Confirm Role Change
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                You are about to change <strong>{user.email}</strong>'s role 
                from <strong>{user.role}</strong> to <strong>{newRole}</strong>.
              </p>
              <div className="p-3 bg-muted rounded-lg">
                <p className="font-medium">Reason:</p>
                <p className="text-sm">{changeReason}</p>
              </div>
              <p className="text-xs text-muted-foreground">
                This action will be logged for security auditing purposes.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRoleChange}
              disabled={isUpdating}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isUpdating ? 'Updating...' : 'Confirm Change'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}