import { Show, useUser } from "@clerk/react";
import { Link, Redirect } from "wouter";
import { Button } from "@/components/ui/button";

export default function Home() {
  const { user, isLoaded } = useUser();

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground animate-pulse">Загрузка...</div>
      </div>
    );
  }

  if (user) {
    const role = user.publicMetadata?.role as string | undefined;
    if (role === "manager") return <Redirect to="/manager" />;
    if (role === "lawyer") return <Redirect to="/lawyer" />;
    if (role === "client") return <Redirect to="/client" />;
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-center p-4">
        <div>
          <h1 className="text-2xl font-bold mb-4">Доступ ожидает подтверждения</h1>
          <p className="text-muted-foreground">Ваша роль еще не назначена. Пожалуйста, обратитесь к администратору.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="h-16 border-b flex items-center justify-between px-6 bg-card">
        <div className="text-xl font-bold text-primary tracking-tight">LegalDesk</div>
        <div className="flex gap-4">
          <Link href="/sign-in">
            <Button variant="outline" data-testid="link-signin">Войти</Button>
          </Link>
          <Link href="/sign-up">
            <Button data-testid="link-signup">Регистрация</Button>
          </Link>
        </div>
      </header>
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-5xl font-extrabold tracking-tight text-foreground max-w-3xl mb-6">
          Профессиональное рабочее пространство для юридического консалтинга
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mb-10">
          Управляйте клиентами, задачами, консультациями и биллингом в единой защищенной среде.
        </p>
        <Link href="/sign-up">
          <Button size="lg" className="h-12 px-8 text-lg" data-testid="button-get-started">
            Начать работу
          </Button>
        </Link>
      </main>
    </div>
  );
}
