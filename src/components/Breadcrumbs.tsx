import { useLocation, Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface BreadcrumbItem {
  title: string;
  href?: string;
}

const routeLabels: Record<string, string> = {
  '/': 'Dashboard',
  '/dashboard/admin': 'Admin Dashboard',
  '/dashboard/rep': 'Rep Dashboard', 
  '/dashboard/customer': 'Customer Dashboard',
  '/quotes': 'Quote Calculator',
  '/managed-services': 'Managed Services',
  '/settings': 'Settings',
  '/admin': 'Admin Panel',
  '/admin/templates': 'Legal Templates',
  '/admin/users': 'User Management',
  '/nda/new': 'New NDA',
  '/nda/list': 'NDA Management',
};

export function Breadcrumbs() {
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter((x) => x);

  const generateBreadcrumbs = (): BreadcrumbItem[] => {
    const breadcrumbs: BreadcrumbItem[] = [
      { title: 'Home', href: '/' }
    ];

    let currentPath = '';
    pathnames.forEach((pathname, index) => {
      currentPath += `/${pathname}`;
      const isLast = index === pathnames.length - 1;
      
      const title = routeLabels[currentPath] || 
                   pathname.charAt(0).toUpperCase() + pathname.slice(1);
      
      breadcrumbs.push({
        title,
        href: isLast ? undefined : currentPath
      });
    });

    return breadcrumbs;
  };

  const breadcrumbs = generateBreadcrumbs();

  // Don't show breadcrumbs on home page
  if (location.pathname === '/') {
    return null;
  }

  return (
    <div className="border-b bg-gradient-to-r from-muted/30 to-muted/50 backdrop-blur-sm">
      <div className="container py-4">
        <Breadcrumb>
          <BreadcrumbList>
            {breadcrumbs.map((breadcrumb, index) => (
              <div key={index} className="flex items-center">
                {index > 0 && <BreadcrumbSeparator className="text-muted-foreground/60" />}
                <BreadcrumbItem>
                  {breadcrumb.href ? (
                    <BreadcrumbLink asChild>
                      <Link 
                        to={breadcrumb.href}
                        className="flex items-center gap-1.5 hover:text-primary transition-colors text-sm font-medium"
                      >
                        {index === 0 && <Home className="h-3.5 w-3.5" />}
                        {breadcrumb.title}
                      </Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                      {index === 0 && <Home className="h-3.5 w-3.5" />}
                      {breadcrumb.title}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </div>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </div>
  );
}