import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Redirect } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { LogOut, Plus, Trash2, Users, Copy, Check } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const roleLabels: Record<string, string> = {
  client: "Клиент",
  lawyer: "Юрист",
  manager: "Руководитель",
  admin: "Администратор",
};

const roleBadgeVariant: Record<string, "default" | "secondary" | "outline"> = {
  client: "secondary",
  lawyer: "default",
  manager: "outline",
  admin: "outline",
};

interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  phone?: string;
  inviteStatus?: string;
  createdAt: string;
}

interface InviteForm {
  email: string;
  fullName: string;
  role: string;
  companyName: string;
  position: string;
}

function useAdminUsers() {
  return useQuery<User[]>({
    queryKey: ["admin-users"],
    queryFn: () => fetch("/api/admin/users", { credentials: "include" }).then(r => r.json()),
  });
}

export default function AdminPage() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: users, isLoading } = useAdminUsers();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<InviteForm>({ email: "", fullName: "", role: "lawyer", companyName: "", position: "" });
  const [lastInviteCode, setLastInviteCode] = useState<{ code: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Set<string>>(new Set());
  const deleteTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  if (!user || user.role !== "admin") return <Redirect to="/" />;

  const isClient = form.role === "client";

  const inviteMutation = useMutation({
    mutationFn: (data: InviteForm) =>
      fetch("/api/admin/users/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      }).then(async (r) => {
        if (!r.ok) throw new Error((await r.json()).error ?? "Ошибка");
        return r.json();
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setLastInviteCode({ code: data.inviteCode, email: data.email });
      setForm({ email: "", fullName: "", role: "lawyer", companyName: "", position: "" });
      toast({ title: "Пользователь приглашён", description: `Код отправлен на ${data.email}` });
    },
    onError: (err: Error) => {
      toast({ title: "Ошибка", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) =>
      fetch(`/api/admin/users/${userId}`, { method: "DELETE", credentials: "include" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const handleDeleteClick = (u: User) => {
    setPendingDelete((prev) => new Set(prev).add(u.id));

    const { dismiss } = toast({
      title: "Пользователь удалён",
      description: u.fullName,
      duration: 5000,
      action: (
        <ToastAction
          altText="Отменить удаление"
          onClick={() => {
            const timer = deleteTimers.current.get(u.id);
            if (timer) clearTimeout(timer);
            deleteTimers.current.delete(u.id);
            setPendingDelete((prev) => {
              const next = new Set(prev);
              next.delete(u.id);
              return next;
            });
            dismiss();
          }}
        >
          Отменить
        </ToastAction>
      ),
    });

    const timer = setTimeout(() => {
      deleteTimers.current.delete(u.id);
      setPendingDelete((prev) => {
        const next = new Set(prev);
        next.delete(u.id);
        return next;
      });
      deleteMutation.mutate(u.id);
    }, 5000);

    deleteTimers.current.set(u.id, timer);
  };

  const handleCopy = () => {
    if (lastInviteCode) {
      navigator.clipboard.writeText(lastInviteCode.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="h-16 border-b flex items-center justify-between px-6 bg-card">
        <div className="flex items-center gap-3">
          <div className="text-xl font-bold text-primary tracking-tight">LegalDesk</div>
          <Badge variant="outline" className="text-xs">Администратор</Badge>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">{user.email}</span>
          <Button variant="ghost" size="sm" onClick={logout} className="gap-2 text-destructive hover:text-destructive">
            <LogOut className="h-4 w-4" />
            Выйти
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Управление пользователями</h1>
            <p className="text-muted-foreground text-sm mt-1">Приглашайте пользователей — они получат код на email</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Пригласить пользователя
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Пригласить пользователя</DialogTitle>
              </DialogHeader>
              <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  inviteMutation.mutate(form);
                  setOpen(false);
                }}
              >
                <div className="flex flex-col gap-1.5">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    placeholder="user@example.com"
                    value={form.email}
                    onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Роль</Label>
                  <Select value={form.role} onValueChange={(v) => setForm(f => ({ ...f, role: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lawyer">Юрист</SelectItem>
                      <SelectItem value="manager">Руководитель</SelectItem>
                      <SelectItem value="client">Клиент</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {isClient ? (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label>Название компании</Label>
                      <Input
                        placeholder="ООО «Ромашка»"
                        value={form.companyName}
                        onChange={(e) => setForm(f => ({ ...f, companyName: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>Фамилия Имя представителя</Label>
                      <Input
                        placeholder="Иванов Иван Иванович"
                        value={form.fullName}
                        onChange={(e) => setForm(f => ({ ...f, fullName: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>Должность представителя</Label>
                      <Input
                        placeholder="Генеральный директор"
                        value={form.position}
                        onChange={(e) => setForm(f => ({ ...f, position: e.target.value }))}
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <Label>Фамилия Имя</Label>
                    <Input
                      placeholder="Иванов Иван Иванович"
                      value={form.fullName}
                      onChange={(e) => setForm(f => ({ ...f, fullName: e.target.value }))}
                      required
                    />
                  </div>
                )}

                <Button type="submit" disabled={inviteMutation.isPending}>
                  {inviteMutation.isPending ? "Отправка..." : "Отправить приглашение"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {lastInviteCode && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Код приглашения для {lastInviteCode.email}</CardTitle>
              <CardDescription>Код также отправлен на email пользователя</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              <div className="flex-1 font-mono text-2xl font-bold tracking-widest text-primary bg-background border rounded px-4 py-2 text-center">
                {lastInviteCode.code}
              </div>
              <Button variant="outline" size="icon" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setLastInviteCode(null)}>Скрыть</Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Пользователи системы
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-muted-foreground animate-pulse py-4 text-center">Загрузка...</div>
            ) : !users?.length ? (
              <div className="text-muted-foreground py-4 text-center">Нет пользователей</div>
            ) : (
              <div className="divide-y">
                {users.filter((u) => !pendingDelete.has(u.id)).map((u) => (
                  <div key={u.id} className="flex items-center justify-between py-3 gap-4">
                    <div className="flex flex-col">
                      <span className="font-medium">{u.fullName}</span>
                      <span className="text-sm text-muted-foreground">{u.email}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={roleBadgeVariant[u.role] ?? "secondary"}>
                        {roleLabels[u.role] ?? u.role}
                      </Badge>
                      {u.inviteStatus === "pending" && (
                        <Badge variant="outline" className="text-orange-500 border-orange-300">Ожидает</Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteClick(u)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
