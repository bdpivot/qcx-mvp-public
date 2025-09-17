import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Search, UserPlus, Edit, Trash2, Mail, User, Shield, Settings } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { CreateUserDialog } from '@/components/CreateUserDialog';
import { SecureRoleManager } from '@/components/SecureRoleManager';
import { auditLogger } from '@/lib/auditLogger';

interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  company_name: string | null;
  role: 'admin' | 'rep' | 'customer' | 'manager';
  created_at: string;
  updated_at: string;
}

export function UserManagement() {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [availableRoles, setAvailableRoles] = useState<Array<{id: string, name: string}>>([]);

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
      fetchRoles();
    }
  }, [isAdmin]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      
      // Enhanced security: verify admin access before attempting to fetch users
      if (!isAdmin) {
        auditLogger.logSecurityEvent('unauthorized_users_access', {
          attempted_action: 'fetch_all_users',
          reason: 'insufficient_permissions'
        });
        throw new Error('Unauthorized access to user data');
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        // Log potential security issue if RLS is working correctly
        if (error.code === 'PGRST116' || error.message.includes('row-level security')) {
          auditLogger.logSecurityEvent('rls_protection_active', {
            attempted_resource: 'user_profiles',
            protection_triggered: true
          });
        }
        throw error;
      }

      setUsers(data || []);

      // Enhanced audit logging for user profile access
      auditLogger.logSecurityEvent('admin_users_accessed', {
        event_type: 'users_viewed',
        resource_type: 'user_profiles',
        details: { 
          user_count: data?.length || 0,
          search_term: searchTerm,
          access_timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Error fetching users:', error);
      
      // Enhanced error handling for security violations
      if (error instanceof Error) {
        if (error.message.includes('Unauthorized') || error.message.includes('permission')) {
          toast.error('Access denied: Insufficient permissions to view user data');
        } else if (error.message.includes('row-level security')) {
          toast.error('Security policy prevented access to user data');
        } else {
          toast.error('Failed to fetch users: ' + error.message);
        }
      } else {
        toast.error('Failed to fetch users');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchRoles = async () => {
    try {
      const { data, error } = await supabase
        .from('roles')
        .select('id, name')
        .order('name');

      if (error) throw error;
      setAvailableRoles(data || []);
    } catch (error) {
      console.error('Error fetching roles:', error);
    }
  };

  // Role updates now handled by SecureRoleManager component

  const updateUserProfile = async (user: Profile) => {
    try {
      // Enhanced security check before updating
      if (!isAdmin) {
        auditLogger.logSecurityEvent('unauthorized_user_update_attempt', {
          target_user_id: user.id,
          target_email: user.email,
          reason: 'insufficient_permissions'
        });
        throw new Error('Unauthorized: Only admins can update user profiles');
      }

      // Log the profile update attempt for audit trail
      auditLogger.logSecurityEvent('admin_user_profile_update_attempt', {
        target_user_id: user.id,
        target_email: user.email,
        updated_fields: ['full_name', 'company_name', 'role'],
        old_values: editingUser ? {
          full_name: editingUser.full_name,
          company_name: editingUser.company_name,
          role: editingUser.role
        } : null,
        new_values: {
          full_name: user.full_name,
          company_name: user.company_name,
          role: user.role
        }
      });

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: user.full_name,
          company_name: user.company_name,
          role: user.role
        })
        .eq('id', user.id);

      if (error) {
        // Enhanced error logging for security violations
        auditLogger.logSecurityEvent('user_profile_update_failed', {
          target_user_id: user.id,
          error_code: error.code,
          error_message: error.message,
          security_violation: error.message.includes('row-level security') || error.message.includes('permission')
        });
        throw error;
      }
      
      // Log successful update
      auditLogger.logSecurityEvent('user_profile_updated_successfully', {
        target_user_id: user.id,
        target_email: user.email,
        updated_by_admin: true
      });

      toast.success('User profile updated successfully');
      setIsEditDialogOpen(false);
      setEditingUser(null);
      fetchUsers();
    } catch (error) {
      console.error('Error updating user profile:', error);
      
      if (error instanceof Error) {
        if (error.message.includes('Unauthorized') || error.message.includes('permission')) {
          toast.error('Access denied: Insufficient permissions to update user profiles');
        } else if (error.message.includes('row-level security')) {
          toast.error('Security policy prevented profile update');
        } else {
          toast.error('Failed to update user profile: ' + error.message);
        }
      } else {
        toast.error('Failed to update user profile');
      }
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.company_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRole = selectedRole === 'all' || user.role === selectedRole;
    
    return matchesSearch && matchesRole;
  });

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'admin': return 'destructive';
      case 'rep': return 'default';
      case 'customer': return 'secondary';
      default: return 'outline';
    }
  };

  const stats = {
    total: users.length,
    admins: users.filter(u => u.role === 'admin').length,
    reps: users.filter(u => u.role === 'rep').length,
    customers: users.filter(u => u.role === 'customer').length,
  };

  if (!isAdmin) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p>You need admin privileges to access user management.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">User Management</h1>
          <p className="text-muted-foreground">Manage user accounts and permissions</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <a href="/admin/security-audit">
              <Shield className="mr-2 h-4 w-4" />
              Security Logs
            </a>
          </Button>
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Add User
          </Button>
        </div>
      </div>

      {/* Security Notice */}
      <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950 dark:border-orange-800">
        <CardHeader>
          <CardTitle className="text-orange-800 dark:text-orange-200 flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Enhanced Security Active
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-orange-700 dark:text-orange-300 text-sm">
            User profile access is now secured with enhanced Row Level Security policies and comprehensive audit logging. 
            All access to user personal information is monitored and logged for security compliance.
          </p>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <User className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Administrators</CardTitle>
            <Badge variant="destructive" className="h-4 w-4 rounded-full p-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.admins}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sales Reps</CardTitle>
            <Badge variant="default" className="h-4 w-4 rounded-full p-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.reps}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Customers</CardTitle>
            <Badge variant="secondary" className="h-4 w-4 rounded-full p-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.customers}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label htmlFor="search">Search Users</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by name, email, or company..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <div className="w-48">
              <Label htmlFor="role-filter">Filter by Role</Label>
              <Select value={selectedRole} onValueChange={setSelectedRole}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    {availableRoles.map((role) => (
                      <SelectItem key={role.id} value={role.name}>
                        {role.name.charAt(0).toUpperCase() + role.name.slice(1)}s
                      </SelectItem>
                    ))}
                  </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>Users ({filteredUsers.length})</CardTitle>
          <CardDescription>
            Manage user accounts, roles, and permissions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <div className="flex-shrink-0">
                          <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                            <User className="w-4 h-4 text-gray-600" />
                          </div>
                        </div>
                        <div>
                          <div className="font-medium">{user.full_name || 'No name'}</div>
                          <div className="text-sm text-muted-foreground flex items-center">
                            <Mail className="w-3 h-3 mr-1" />
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{user.company_name || '-'}</TableCell>
                        <TableCell>
                          <Badge variant={getRoleBadgeVariant(user.role)}>
                            {user.role}
                          </Badge>
                        </TableCell>
                    <TableCell>
                      {new Date(user.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingUser(user);
                            setIsEditDialogOpen(true);
                          }}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit User Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user information and permissions.
            </DialogDescription>
          </DialogHeader>
          {editingUser && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="full_name">Full Name</Label>
                <Input
                  id="full_name"
                  value={editingUser.full_name || ''}
                  onChange={(e) => setEditingUser({
                    ...editingUser,
                    full_name: e.target.value
                  })}
                />
              </div>
              <div>
                <Label htmlFor="company_name">Company Name</Label>
                <Input
                  id="company_name"
                  value={editingUser.company_name || ''}
                  onChange={(e) => setEditingUser({
                    ...editingUser,
                    company_name: e.target.value
                  })}
                />
              </div>
              <SecureRoleManager
                user={editingUser}
                onRoleUpdate={() => {
                  fetchUsers();
                  setIsEditDialogOpen(false);
                  setEditingUser(null);
                }}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => editingUser && updateUserProfile(editingUser)}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create User Dialog */}
      <CreateUserDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onUserCreated={fetchUsers}
      />
    </div>
  );
}