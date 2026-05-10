import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { Checkbox } from "@/components/ui/checkbox";

export default function AcceptInvitePage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [form, setForm] = useState({ email: "", code: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentGiven) {
      toast({ title: "Необходимо согласие", description: "Дайте согласие на обработку персональных данных", variant: "destructive" });
      return;
    }
    if (form.password !== form.confirm) {
      toast({ title: "Ошибка", description: "Пароли не совпадают", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const r = await fetch("/api/auth/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: form.email, code: form.code, password: form.password }),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.error ?? "Ошибка активации");
      }
      toast({ title: "Пароль установлен!", description: "Теперь вы можете войти в систему" });
      setLocation("/sign-in");
    } catch (err: any) {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="text-2xl font-bold text-primary tracking-tight mb-1">LegalDesk</div>
          <CardTitle className="text-xl">Активация аккаунта</CardTitle>
          <CardDescription>Введите ваш email, код приглашения и придумайте пароль</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="code">Код приглашения</Label>
              <Input
                id="code"
                placeholder="ABC123"
                value={form.code}
                onChange={(e) => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                required
                className="font-mono tracking-widest text-center text-lg uppercase"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Новый пароль</Label>
              <Input
                id="password"
                type="password"
                placeholder="Минимум 6 символов"
                value={form.password}
                onChange={(e) => setForm(f => ({ ...f, password: e.target.value }))}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirm">Подтвердите пароль</Label>
              <Input
                id="confirm"
                type="password"
                placeholder="Повторите пароль"
                value={form.confirm}
                onChange={(e) => setForm(f => ({ ...f, confirm: e.target.value }))}
                required
              />
            </div>

            <div className="flex items-start gap-3 pt-1">
              <Checkbox
                id="consent"
                checked={consentGiven}
                onCheckedChange={(checked) => setConsentGiven(checked === true)}
                className="mt-0.5 shrink-0"
              />
              <label htmlFor="consent" className="text-sm text-muted-foreground leading-snug cursor-pointer select-none">
                Даю согласие на обработку персональных данных в соответствии с{" "}
                <a
                  href="/privacy-policy.pdf"
                  download="Политика_в_отношении_персональных_данных.pdf"
                  className="text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                >
                  Политикой
                </a>{" "}
                в отношении персональных данных
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={loading || !consentGiven}>
              {loading ? "Активация..." : "Установить пароль"}
            </Button>
          </form>
          <div className="mt-4 text-center text-sm text-muted-foreground">
            <Link href="/sign-in" className="text-primary hover:underline">
              Вернуться ко входу
            </Link>
          </div>
        </CardContent>
      </Card>

      <p className="mt-6 text-xs text-muted-foreground text-center max-w-md">
        Персональные данные обрабатываются в соответствии с{" "}
        <a
          href="/privacy-policy.pdf"
          download="Политика_в_отношении_персональных_данных.pdf"
          className="underline underline-offset-2 hover:text-foreground transition-colors"
        >
          Политикой
        </a>{" "}
        в отношении персональных данных.
      </p>
    </div>
  );
}
