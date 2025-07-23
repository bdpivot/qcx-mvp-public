import { Navigation } from './Navigation';
import { Breadcrumbs } from './Breadcrumbs';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <Breadcrumbs />
      <main className="container py-6">
        {children}
      </main>
    </div>
  );
}