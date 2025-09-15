import { useAuth } from '@/hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { auditLogger } from '@/lib/auditLogger';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'admin' | 'rep' | 'customer' | 'manager';
  allowedRoles?: ('admin' | 'rep' | 'customer' | 'manager')[];
}

export function ProtectedRoute({ 
  children, 
  requiredRole, 
  allowedRoles 
}: ProtectedRouteProps) {
  const { user, profile, loading } = useAuth();

  console.log('ProtectedRoute check:', { 
    loading, 
    hasUser: !!user, 
    hasProfile: !!profile, 
    userRole: profile?.role,
    requiredRole,
    allowedRoles,
    currentPath: window.location.pathname
  });

  // Show loading while checking authentication
  if (loading) {
    console.log('ProtectedRoute: showing loading');
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!user || !profile) {
    console.log('ProtectedRoute: no user or profile, redirecting to /');
    // Log unauthorized access attempt
    auditLogger.logSecurityEvent('unauthorized_access', {
      attempted_route: window.location.pathname,
      required_role: requiredRole,
      allowed_roles: allowedRoles
    });
    
    return <Navigate to="/" replace />;
  }

  // Check role-based access
  if (requiredRole && profile.role !== requiredRole) {
    console.log('ProtectedRoute: insufficient role, redirecting to /', { userRole: profile.role, requiredRole });
    // Log insufficient permissions
    auditLogger.logSecurityEvent('insufficient_permissions', {
      user_role: profile.role,
      required_role: requiredRole,
      attempted_route: window.location.pathname
    });
    
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    console.log('ProtectedRoute: role not in allowed roles, redirecting to /', { userRole: profile.role, allowedRoles });
    // Log insufficient permissions
    auditLogger.logSecurityEvent('insufficient_permissions', {
      user_role: profile.role,
      allowed_roles: allowedRoles,
      attempted_route: window.location.pathname
    });
    
    return <Navigate to="/" replace />;
  }

  console.log('ProtectedRoute: access granted, rendering children');
  return <>{children}</>;
}