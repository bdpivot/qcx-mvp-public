import { useAuth } from '@/hooks/useAuth';
import { Button } from './ui/button';
import { 
  Home, 
  Calculator, 
  Settings, 
  FileText, 
  Users, 
  Shield,
  BookOpen,
  Menu,
  LogOut,
  Bug
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from './ui/avatar';

interface NavigationItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  roles?: ('admin' | 'rep' | 'customer' | 'manager')[];
}

const navigationItems: NavigationItem[] = [
  {
    title: 'Dashboard',
    href: '/',
    icon: Home,
    description: 'Overview and quick actions',
  },
  {
    title: 'Quotes & Proposals',
    href: '/quotes',
    icon: Calculator,
    description: 'Create and manage quotes',
    roles: ['admin', 'rep'],
  },
  {
    title: 'Legal Agreements',
    href: '/legal-agreements',
    icon: FileText,
    description: 'Manage NDAs, quotes, and contracts',
    roles: ['admin', 'rep'],
  },
  {
    title: 'Service Builder',
    href: '/managed-services',
    icon: Settings,
    description: 'Managed services quote wizard',
    roles: ['admin', 'rep'],
  },
  {
    title: 'Support Center',
    href: '/bug-reports',
    icon: Bug,
    description: 'Submit and track issues',
  },
];

const adminItems: NavigationItem[] = [
  {
    title: 'Admin Panel',
    href: '/admin',
    icon: Shield,
    description: 'System administration',
    roles: ['admin'],
  },
  {
    title: 'Legal Templates',
    href: '/admin/templates',
    icon: BookOpen,
    description: 'Manage document templates',
    roles: ['admin', 'manager'],
  },
  {
    title: 'Quote Templates',
    href: '/admin/quote-templates',
    icon: Calculator,
    description: 'Manage quote templates',
    roles: ['admin', 'manager'],
  },
  {
    title: 'User Management',
    href: '/admin/users',
    icon: Users,
    description: 'Manage user accounts',
    roles: ['admin'],
  },
];

export function Navigation() {
  const { profile, signOut } = useAuth();
  const location = useLocation();

  const isActive = (href: string) => {
    if (href === '/') {
      return location.pathname === '/' || 
             location.pathname.startsWith('/dashboard');
    }
    return location.pathname.startsWith(href);
  };

  const canAccess = (item: NavigationItem) => {
    if (!item.roles) return true;
    return profile && item.roles.includes(profile.role);
  };

  const filteredNavItems = navigationItems.filter(canAccess);
  const filteredAdminItems = adminItems.filter(canAccess);

  const getUserInitials = () => {
    if (profile?.full_name) {
      return profile.full_name
        .split(' ')
        .map(name => name[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
    return profile?.email?.[0]?.toUpperCase() || 'U';
  };

  const getRoleColor = () => {
    switch (profile?.role) {
      case 'admin': return 'bg-destructive';
      case 'rep': return 'bg-info';
      case 'customer': return 'bg-success';
      default: return 'bg-muted';
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card/80 backdrop-blur-md supports-[backdrop-filter]:bg-card/60 shadow-sm">
      <div className="container flex h-16 items-center">
        {/* Logo/Brand */}
        <div className="mr-6 flex">
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="relative">
              <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center shadow-sm group-hover:shadow-md transition-all">
                <span className="text-sm font-bold text-primary-foreground">Q</span>
              </div>
            </div>
            <div className="hidden sm:block">
              <span className="font-bold text-lg bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
                QCX
              </span>
              <div className="text-xs text-muted-foreground -mt-1">
                Business Portal
              </div>
            </div>
          </Link>
        </div>

        {/* Desktop Navigation */}
        <NavigationMenu className="hidden md:flex">
          <NavigationMenuList>
            {/* Main Navigation */}
            {filteredNavItems.map((item) => (
              <NavigationMenuItem key={item.href}>
                <NavigationMenuLink asChild>
                   <Link
                    to={item.href}
                    className={cn(
                      "group inline-flex h-11 w-max items-center justify-center rounded-lg bg-transparent px-4 py-2 text-sm font-medium transition-all hover:bg-accent/50 hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 hover:shadow-sm",
                      isActive(item.href) && "bg-accent text-accent-foreground shadow-sm border border-accent-foreground/10"
                    )}
                  >
                    <item.icon className="mr-2 h-4 w-4" />
                    {item.title}
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>
            ))}

            {/* Admin Menu */}
            {filteredAdminItems.length > 0 && (
              <NavigationMenuItem>
                <NavigationMenuTrigger className={cn(
                  filteredAdminItems.some(item => isActive(item.href)) && "bg-accent text-accent-foreground"
                )}>
                  <Shield className="mr-2 h-4 w-4" />
                  Admin
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-[400px] gap-3 p-4 md:w-[500px] md:grid-cols-2 lg:w-[600px]">
                    {filteredAdminItems.map((item) => (
                      <li key={item.href}>
                        <NavigationMenuLink asChild>
                          <Link
                            to={item.href}
                            className={cn(
                              "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                              isActive(item.href) && "bg-accent text-accent-foreground"
                            )}
                          >
                            <div className="flex items-center space-x-2">
                              <item.icon className="h-4 w-4" />
                              <div className="text-sm font-medium leading-none">
                                {item.title}
                              </div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              {item.description}
                            </p>
                          </Link>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>
            )}
          </NavigationMenuList>
        </NavigationMenu>

        {/* Mobile Menu */}
        <div className="flex md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[200px]">
              {filteredNavItems.map((item) => (
                <DropdownMenuItem key={item.href} asChild>
                  <Link to={item.href} className="flex items-center">
                    <item.icon className="mr-2 h-4 w-4" />
                    {item.title}
                  </Link>
                </DropdownMenuItem>
              ))}
              {filteredAdminItems.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  {filteredAdminItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center">
                        <item.icon className="mr-2 h-4 w-4" />
                        {item.title}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* User Menu */}
        <div className="ml-auto flex items-center space-x-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className={cn("text-white", getRoleColor())}>
                    {getUserInitials()}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end">
              <div className="flex items-center justify-start gap-2 p-2">
                <div className="flex flex-col space-y-1 leading-none">
                  {profile?.full_name && (
                    <p className="font-medium">{profile.full_name}</p>
                  )}
                  <p className="w-[200px] truncate text-sm text-muted-foreground">
                    {profile?.email}
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {profile?.role}
                  </p>
                </div>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={signOut}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}