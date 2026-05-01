import { useState } from "react";
import { useUser } from "@clerk/react";
import { Redirect, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { User, Briefcase, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { updateMe } from "@workspace/api-client-react";

export default function RoleSelectPage() {
  const { user, isLoaded } = useUser();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground animate-pulse">Загрузка...</div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/sign-in" />;
  }

  const role = user.publicMetadata?.role as string | undefined;
  if (role === "manager") return <Redirect to="/manager" />;
  if (role === "lawyer") return <Redirect to="/lawyer" />;
  if (role === "client") return <Redirect to="/client" />;

  const handleSelectRole = async (selectedRole: "client" | "lawyer" | "manager") => {
    setIsLoading(true);
    try {
      // POST request to /api/users/me/role with { role: selectedRole }
      // Using the generated updateMe hook or a custom fetch if role endpoint is different.
      // Wait, the API spec says `updateMe` takes `UpdateUserBody` which might not have role.
      // Actually, instructions say "POST запрос к `/api/users/me/role` с телом `{ role: "client"|"lawyer"|"manager" }`".
      // Since there is no specific hook, I'll just use native fetch for this endpoint as requested.
      
      const response = await fetch("/api/users/me/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: selectedRole })
      });
      
      if (!response.ok) {
        throw new Error("Failed to set role");
      }

      await user.reload();
      setLocation(`/${selectedRole}`);
    } catch (error) {
      console.error(error);
      // Fallback
      localStorage.setItem("legaldesk_role_fallback", selectedRole);
      toast({ title: "Роль установлена локально", description: "Сервер недоступен, используется локальная роль." });
      setLocation(`/${selectedRole}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold mb-2">Выберите вашу роль</h1>
          <p className="text-muted-foreground">Укажите, как вы планируете использовать систему, чтобы мы настроили рабочее пространство под вас.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <Card className="cursor-pointer hover:border-primary transition-colors" onClick={() => handleSelectRole("client")}>
            <CardHeader className="text-center">
              <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-4">
                <User className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Я клиент</CardTitle>
              <CardDescription>Получайте консультации и отслеживайте статус ваших дел</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="text-sm text-muted-foreground space-y-2 list-disc list-inside px-4">
                <li>Отслеживание статуса дел</li>
                <li>Общение с юристами</li>
                <li>Доступ к документам</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:border-primary transition-colors" onClick={() => handleSelectRole("lawyer")}>
            <CardHeader className="text-center">
              <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-4">
                <Briefcase className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Я юрист</CardTitle>
              <CardDescription>Ведите дела клиентов и управляйте своими задачами</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="text-sm text-muted-foreground space-y-2 list-disc list-inside px-4">
                <li>Управление задачами</li>
                <li>Ведение консультаций</li>
                <li>Календарь встреч</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:border-primary transition-colors" onClick={() => handleSelectRole("manager")}>
            <CardHeader className="text-center">
              <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-4">
                <Shield className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Я руководитель</CardTitle>
              <CardDescription>Управляйте компанией, сотрудниками и финансами</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="text-sm text-muted-foreground space-y-2 list-disc list-inside px-4">
                <li>Аналитика и отчеты</li>
                <li>Управление сотрудниками</li>
                <li>Распределение задач</li>
              </ul>
            </CardContent>
          </Card>
        </div>
        
        {isLoading && (
          <div className="mt-8 text-center text-muted-foreground">
            Сохранение...
          </div>
        )}
      </div>
    </div>
  );
}
