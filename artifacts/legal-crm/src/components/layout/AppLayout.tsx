import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Calendar,
  MessageSquare,
  FileText,
  CreditCard,
  BarChart,
  Megaphone,
  LogOut,
  Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
}

const managerNav: NavItem[] = [
  { title: "Дашборд", href: "/manager", icon: LayoutDashboard },
  { title: "Клиенты", href: "/manager/clients", icon: Users },
  { title: "Сотрудники", href: "/manager/employees", icon: Briefcase },
  { title: "Консультации", href: "/manager/consultations", icon: MessageSquare },
  { title: "Задачи", href: "/manager/tasks", icon: FileText },
  { title: "Биллинг", href: "/manager/billing", icon: CreditCard },
  { title: "Календарь", href: "/manager/calendar", icon: Calendar },
  { title: "Аналитика", href: "/manager/analytics", icon: BarChart },
  { title: "Рассылка", href: "/manager/broadcast", icon: Megaphone },
];

const lawyerNav: NavItem[] = [
  { title: "Дашборд", href: "/lawyer", icon: LayoutDashboard },
  { title: "Клиенты", href: "/lawyer/clients", icon: Users },
  { title: "Консультации", href: "/lawyer/consultations", icon: MessageSquare },
  { title: "Задачи", href: "/lawyer/tasks", icon: FileText },
  { title: "Биллинг", href: "/lawyer/billing", icon: CreditCard },
  { title: "Календарь", href: "/lawyer/calendar", icon: Calendar },
];

const clientNav: NavItem[] = [
  { title: "Главная", href: "/client", icon: LayoutDashboard },
  { title: "Консультации", href: "/client/consultations", icon: MessageSquare },
  { title: "Документы", href: "/client/documents", icon: FileText },
  { title: "Биллинг", href: "/client/billing", icon: CreditCard },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [location] = useLocation();

  const role = user?.role;

  let navItems: NavItem[] = [];
  if (role === "manager") navItems = managerNav;
  if (role === "lawyer") navItems = lawyerNav;
  if (role === "client") navItems = clientNav;

  const NavLinks = () => (
    <div className="flex flex-col gap-2 p-4">
      {navItems.map((item) => {
        const isActive = location === item.href || (location.startsWith(item.href) && item.href !== "/manager" && item.href !== "/lawyer" && item.href !== "/client");
        return (
          <Link key={item.href} href={item.href}>
            <Button
              variant={isActive ? "secondary" : "ghost"}
              className="w-full justify-start gap-2"
              data-testid={`nav-${item.href.replace(/\//g, "-")}`}
            >
              <item.icon className="h-4 w-4" />
              {item.title}
            </Button>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="hidden md:flex w-64 flex-col border-r bg-card">
        <div className="h-16 flex items-center px-6 border-b font-bold text-lg text-primary tracking-tight">
          LegalDesk
        </div>
        <div className="flex-1 overflow-auto">
          <NavLinks />
        </div>
        <div className="p-4 border-t">
          <div className="flex items-center gap-3 px-2 py-2 mb-2">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
              {user?.fullName?.charAt(0) || "U"}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm font-medium truncate">{user?.fullName}</span>
              <span className="text-xs text-muted-foreground truncate">{user?.email}</span>
            </div>
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={logout}
            data-testid="btn-signout"
          >
            <LogOut className="h-4 w-4" />
            Выйти
          </Button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden h-16 border-b flex items-center justify-between px-4 bg-card">
          <div className="font-bold text-lg text-primary">LegalDesk</div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64 flex flex-col">
              <div className="h-16 flex items-center px-6 border-b font-bold text-lg text-primary">
                LegalDesk
              </div>
              <div className="flex-1 overflow-auto">
                <NavLinks />
              </div>
              <div className="p-4 border-t">
                <Button variant="ghost" className="w-full justify-start gap-2 text-destructive" onClick={logout}>
                  <LogOut className="h-4 w-4" />
                  Выйти
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </header>

        <main className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </main>
        <footer className="border-t px-4 md:px-8 py-3 text-center text-xs text-muted-foreground bg-card shrink-0">
          Персональные данные обрабатываются в соответствии с{" "}
          <a
            href="/privacy-policy.pdf"
            download="Политика_в_отношении_персональных_данных.pdf"
            className="underline underline-offset-2 hover:text-foreground transition-colors"
          >
            Политикой
          </a>{" "}
          в отношении персональных данных.
        </footer>
      </div>
    </div>
  );
}
