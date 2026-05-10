import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useListClients, useListEmployees } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Plus, CalendarDays } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";

interface CalendarEvent {
  id: string;
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  clientId?: string | null;
  assignedToId?: string | null;
  clientName?: string | null;
  assignedToName?: string | null;
  createdById?: string | null;
}

function useEvents(lawyerFilter: string) {
  const params = new URLSearchParams();
  if (lawyerFilter && lawyerFilter !== "all") params.set("assignedTo", lawyerFilter);
  return useQuery<CalendarEvent[]>({
    queryKey: ["calendar-events-manager", lawyerFilter],
    queryFn: () =>
      fetch(`/api/events${params.toString() ? "?" + params.toString() : ""}`, { credentials: "include" })
        .then(r => r.json())
        .then(d => Array.isArray(d) ? d : []),
    refetchInterval: 30000,
  });
}

function groupByDate(events: CalendarEvent[]) {
  const map = new Map<string, CalendarEvent[]>();
  for (const ev of events) {
    if (!ev.startAt || isNaN(new Date(ev.startAt).getTime())) continue;
    const key = new Date(ev.startAt).toISOString().substring(0, 10);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(ev);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

export default function ManagerCalendar() {
  const { user } = useAuth();
  const { data: clients } = useListClients();
  const { data: employees } = useListEmployees();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [lawyerFilter, setLawyerFilter] = useState("all");
  const [open, setOpen] = useState(false);

  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formStart, setFormStart] = useState("");
  const [formEnd, setFormEnd] = useState("");
  const [formClientId, setFormClientId] = useState("none");
  const [formAssignedTo, setFormAssignedTo] = useState("me");

  const { data: rawEvents, isLoading } = useEvents(lawyerFilter);
  const events = Array.isArray(rawEvents) ? rawEvents : [];

  const createMutation = useMutation({
    mutationFn: (body: object) =>
      fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar-events-manager"] });
      toast({ title: "Событие добавлено" });
      setOpen(false);
      setFormTitle(""); setFormDesc(""); setFormStart(""); setFormEnd("");
      setFormClientId("none"); setFormAssignedTo("me");
    },
    onError: () => toast({ title: "Ошибка", variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formStart || !formEnd) {
      toast({ title: "Заполните обязательные поля", variant: "destructive" });
      return;
    }
    const assignedToId = formAssignedTo === "me"
      ? user?.id
      : formAssignedTo === "none" ? undefined : formAssignedTo;

    createMutation.mutate({
      title: formTitle,
      description: formDesc || undefined,
      startAt: new Date(formStart).toISOString(),
      endAt: new Date(formEnd).toISOString(),
      clientId: formClientId === "none" ? undefined : formClientId,
      assignedToId,
    });
  };

  const grouped = groupByDate(events);

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Календарь</h1>
          <div className="flex items-center gap-3">
            <Select value={lawyerFilter} onValueChange={setLawyerFilter}>
              <SelectTrigger className="h-9 w-48 text-sm">
                <SelectValue placeholder="Все юристы" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все участники</SelectItem>
                <SelectItem value={user?.id ?? "me"}>Только мои</SelectItem>
                {employees?.filter(e => e.userId).map(e => (
                  <SelectItem key={e.userId!} value={e.userId!}>{e.fullName}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" /> Создать событие
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Новое событие</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Название *</label>
                    <Input value={formTitle} onChange={e => setFormTitle(e.target.value)} placeholder="Название события" required />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Описание</label>
                    <Textarea value={formDesc} onChange={e => setFormDesc(e.target.value)} rows={2} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Начало *</label>
                      <Input type="datetime-local" value={formStart} onChange={e => setFormStart(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Конец *</label>
                      <Input type="datetime-local" value={formEnd} onChange={e => setFormEnd(e.target.value)} required />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Клиент</label>
                    <Select value={formClientId} onValueChange={setFormClientId}>
                      <SelectTrigger><SelectValue placeholder="Без клиента" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Без клиента</SelectItem>
                        {clients?.items?.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>{c.companyName}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Назначить</label>
                    <Select value={formAssignedTo} onValueChange={setFormAssignedTo}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="me">Себе (руководитель)</SelectItem>
                        <SelectItem value="none">Не назначать</SelectItem>
                        {employees?.filter(e => e.userId).map(e => (
                          <SelectItem key={e.userId!} value={e.userId!}>{e.fullName}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Сохранение..." : "Сохранить"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map(i => (
              <Card key={i}><CardContent className="p-4"><Skeleton className="h-14 w-full" /></CardContent></Card>
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground bg-muted/20 rounded-lg flex flex-col items-center gap-3">
            <CalendarDays className="h-8 w-8 opacity-40" />
            <p>Событий не запланировано</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {grouped.map(([date, dayEvents]) => (
              <div key={date}>
                <p className="text-sm font-semibold text-muted-foreground mb-2 capitalize">
                  {format(new Date(date + "T12:00:00"), "EEEE, d MMMM yyyy", { locale: ru })}
                </p>
                <div className="flex flex-col gap-2">
                  {dayEvents
                    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
                    .map(event => (
                      <Card key={event.id} className="border-l-4 border-l-primary">
                        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                          <div className="flex items-start gap-4">
                            <div className="text-center shrink-0 min-w-[52px]">
                              <p className="font-bold text-lg text-primary leading-none">
                                {format(new Date(event.startAt), "HH:mm")}
                              </p>
                              {event.endAt && !isNaN(new Date(event.endAt).getTime()) && (
                                <p className="text-xs text-muted-foreground">
                                  {format(new Date(event.endAt), "HH:mm")}
                                </p>
                              )}
                            </div>
                            <div className="flex-1">
                              <p className="font-medium leading-snug">{event.title}</p>
                              {event.description && (
                                <p className="text-sm text-muted-foreground mt-0.5">{event.description}</p>
                              )}
                              <div className="flex flex-wrap gap-2 mt-1.5">
                                {event.clientName && (
                                  <Badge variant="outline" className="text-xs font-normal">
                                    {event.clientName}
                                  </Badge>
                                )}
                                {event.assignedToName && (
                                  <Badge variant="secondary" className="text-xs font-normal">
                                    {event.assignedToName}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
