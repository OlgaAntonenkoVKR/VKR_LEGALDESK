import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

type View = "login" | "forgot" | "change";

export default function SignInPage() {
  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [view, setView] = useState<View>("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [changeLoading, setChangeLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const mustChange = await login(email, password);
      if (mustChange) {
        setView("change");
      } else {
        setLocation("/");
      }
    } catch (err: any) {
      toast({ title: "Ошибка входа", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      const r = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: forgotEmail }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast({ title: "Ошибка", description: body.error ?? "Неизвестная ошибка", variant: "destructive" });
        return;
      }
      if (body.tempPassword) {
        toast({
          title: "Временный пароль",
          description: `Email не настроен. Ваш временный пароль: ${body.tempPassword}`,
        });
      } else {
        toast({ title: "Письмо отправлено", description: "Проверьте почту — временный пароль уже там." });
      }
      setEmail(forgotEmail);
      setPassword("");
      setView("login");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== newPassword2) {
      toast({ title: "Ошибка", description: "Пароли не совпадают", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "Ошибка", description: "Минимум 6 символов", variant: "destructive" });
      return;
    }
    setChangeLoading(true);
    try {
      const r = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newPassword }),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        toast({ title: "Ошибка", description: body.error ?? "Не удалось сменить пароль", variant: "destructive" });
        return;
      }
      toast({ title: "Пароль изменён", description: "Вы успешно установили новый пароль." });
      setLocation("/");
    } finally {
      setChangeLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">

        {view === "login" && (
          <>
            <CardHeader className="text-center">
              <div className="text-2xl font-bold text-primary tracking-tight mb-1">LegalDesk</div>
              <CardTitle className="text-xl">Вход в систему</CardTitle>
              <CardDescription>Введите email и пароль для входа</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                    data-testid="input-email"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Пароль</Label>
                    <button
                      type="button"
                      onClick={() => { setForgotEmail(email); setView("forgot"); }}
                      className="text-xs text-primary hover:underline"
                    >
                      Забыли пароль?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    data-testid="input-password"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading} data-testid="btn-login">
                  {loading ? "Вход..." : "Войти"}
                </Button>
              </form>
              <div className="mt-4 text-center text-sm text-muted-foreground">
                Получили код приглашения?{" "}
                <Link href="/accept-invite" className="text-primary hover:underline">
                  Принять приглашение
                </Link>
              </div>
            </CardContent>
          </>
        )}

        {view === "forgot" && (
          <>
            <CardHeader className="text-center">
              <div className="text-2xl font-bold text-primary tracking-tight mb-1">LegalDesk</div>
              <CardTitle className="text-xl">Восстановление пароля</CardTitle>
              <CardDescription>Введите ваш email — пришлём временный пароль</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleForgot} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="forgot-email">Email</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="you@example.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <Button type="submit" className="w-full" disabled={forgotLoading}>
                  {forgotLoading ? "Отправка..." : "Отправить временный пароль"}
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setView("login")}>
                  Назад к входу
                </Button>
              </form>
            </CardContent>
          </>
        )}

        {view === "change" && (
          <>
            <CardHeader className="text-center">
              <div className="text-2xl font-bold text-primary tracking-tight mb-1">LegalDesk</div>
              <CardTitle className="text-xl">Установите новый пароль</CardTitle>
              <CardDescription>Вы вошли с временным паролем. Придумайте постоянный пароль.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-password">Новый пароль</Label>
                  <Input
                    id="new-password"
                    type="password"
                    placeholder="Минимум 6 символов"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-password2">Повторите пароль</Label>
                  <Input
                    id="new-password2"
                    type="password"
                    placeholder="Повторите пароль"
                    value={newPassword2}
                    onChange={(e) => setNewPassword2(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={changeLoading}>
                  {changeLoading ? "Сохранение..." : "Сохранить пароль"}
                </Button>
              </form>
            </CardContent>
          </>
        )}

      </Card>
    </div>
  );
}
