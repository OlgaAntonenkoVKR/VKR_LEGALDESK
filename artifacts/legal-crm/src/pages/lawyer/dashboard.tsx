import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import {
  ClipboardList, Activity, CheckCircle2, AlertTriangle, Zap,
  Calendar, Plus, ChevronLeft, ChevronRight, Clock, X,
} from "lucide-react";
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, subDays, addDays } from "date-fns";
import { ru } from "date-fns/locale";

// ─── Types ───────────────────────────────────────────────────────────────────

interface LawyerStats {
  newCount: number;
  inProgressCount: number;
  closedCount: number;
  overdueCount: number;
  avgResponseHours: number;
  billingByDate: { date: string; hours: number; amount: number }[];
  billingByClient: { clientId: string; clientName: string; hours: number; amount: number }[];
  topClients: { clientId: string; clientName: string; consultationCount: number; avgResponseHours: number }[];
  inProgressConsultations: { id: string; title: string; clientName: string; clientId: string; dueDate: string | null; isOverdue: boolean }[];
  myClients: { id: string; name: string }[];
}

type PeriodKey = "today" | "month" | "custom";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtHours(h: number) {
  if (!h) return "0 ч";
  const hours = Math.floor(h);
  const mins = Math.round((h - hours) * 60);
  if (!hours) return `${mins} мин`;
  if (!mins) return `${hours} ч`;
  return `${hours} ч ${mins} мин`;
}

function fmtMoney(n: number) {
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(n);
}

function fmtShortDate(d: string) {
  return new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

// ─── Mini Calendar Sidebar ────────────────────────────────────────────────────

interface CalEvent { id: string; title: string; description?: string; startAt: string; endAt: string; clientName?: string }

function CalendarSidebar({ userId }: { userId: string }) {
  const [today] = useState(() => new Date());
  const [calDate, setCalDate] = useState(() => new Date());
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [newTime, setNewTime] = useState("10:00");
  const [newEndTime, setNewEndTime] = useState("11:00");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const dayStart = format(startOfMonth(calDate), "yyyy-MM-dd") + "T00:00:00";
  const dayEnd = format(endOfMonth(calDate), "yyyy-MM-dd") + "T23:59:59";

  const { data: events = [] } = useQuery<CalEvent[]>({
    queryKey: ["lawyer-calendar", userId, format(calDate, "yyyy-MM")],
    queryFn: () => fetch(`/api/events?assignedTo=${userId}&dateFrom=${dayStart}&dateTo=${dayEnd}`, { credentials: "include" })
      .then(r => r.json()).then(d => Array.isArray(d) ? d : []),
    enabled: !!userId,
  });

  const addEventMutation = useMutation({
    mutationFn: () => {
      const startAt = `${newDate}T${newTime}:00`;
      const endAt = `${newDate}T${newEndTime}:00`;
      return fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: newTitle, startAt, endAt, assignedToId: userId }),
      }).then(r => r.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lawyer-calendar", userId] });
      toast({ title: "Событие добавлено" });
      setAddOpen(false);
      setNewTitle("");
    },
  });

  // Build calendar grid
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startPad = (firstDay.getDay() + 6) % 7; // Mon=0
  const days: (number | null)[] = [];
  for (let i = 0; i < startPad; i++) days.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) days.push(d);

  const eventsByDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const ev of events) {
      const key = ev.startAt.substring(0, 10);
      const arr = m.get(key) ?? [];
      arr.push(ev);
      m.set(key, arr);
    }
    return m;
  }, [events]);

  const selectedDateStr = format(calDate, "yyyy-MM-dd");
  const todayStr = format(today, "yyyy-MM-dd");
  const dayEvents = eventsByDay.get(selectedDateStr) ?? [];

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Month nav */}
      <Card>
        <CardHeader className="pb-2 pt-3 px-4">
          <div className="flex items-center justify-between">
            <button onClick={() => setCalDate(new Date(year, month - 1, 1))} className="p-1 rounded hover:bg-muted">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold capitalize">
              {format(calDate, "LLLL yyyy", { locale: ru })}
            </span>
            <button onClick={() => setCalDate(new Date(year, month + 1, 1))} className="p-1 rounded hover:bg-muted">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </CardHeader>
        <CardContent className="px-3 pb-3">
          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(d => (
              <div key={d} className="text-center text-[10px] text-muted-foreground font-medium py-1">{d}</div>
            ))}
          </div>
          {/* Day cells */}
          <div className="grid grid-cols-7 gap-0.5">
            {days.map((day, i) => {
              if (!day) return <div key={`pad-${i}`} />;
              const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDateStr;
              const hasEvents = eventsByDay.has(dateStr);
              return (
                <button
                  key={day}
                  onClick={() => setCalDate(new Date(year, month, day))}
                  className={`relative flex items-center justify-center h-7 w-full rounded text-xs font-medium transition-colors
                    ${isSelected ? "bg-primary text-primary-foreground" : isToday ? "bg-primary/10 text-primary font-bold" : "hover:bg-muted"}
                  `}
                >
                  {day}
                  {hasEvents && !isSelected && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Day events */}
      <Card>
        <CardHeader className="pb-2 pt-3 px-4 flex-row items-center justify-between">
          <CardTitle className="text-sm">
            {selectedDateStr === todayStr ? "Сегодня" : format(calDate, "d MMMM", { locale: ru })}
          </CardTitle>
          <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => setAddOpen(v => !v)}>
            <Plus className="h-3.5 w-3.5" />
            Добавить
          </Button>
        </CardHeader>
        <CardContent className="px-4 pb-3 flex flex-col gap-2">
          {addOpen && (
            <div className="flex flex-col gap-2 p-3 bg-muted/50 rounded-lg border mb-1">
              <Input
                placeholder="Название события"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                className="h-8 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} className="h-8 text-xs" />
                <Input type="time" value={newEndTime} onChange={e => setNewEndTime(e.target.value)} className="h-8 text-xs" />
              </div>
              <Input
                type="date"
                value={newDate}
                onChange={e => setNewDate(e.target.value)}
                className="h-8 text-xs"
              />
              <div className="flex gap-2">
                <Button size="sm" className="flex-1 h-7 text-xs" disabled={!newTitle || addEventMutation.isPending}
                  onClick={() => addEventMutation.mutate()}>
                  {addEventMutation.isPending ? "..." : "Сохранить"}
                </Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setAddOpen(false)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
          {dayEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-2">Нет событий</p>
          ) : (
            dayEvents.map(ev => (
              <div key={ev.id} className="flex gap-2 text-xs border-l-2 border-primary pl-2 py-0.5">
                <div>
                  <p className="font-medium">{ev.title}</p>
                  <p className="text-muted-foreground">
                    {format(new Date(ev.startAt), "HH:mm")} – {format(new Date(ev.endAt), "HH:mm")}
                    {ev.clientName && ` · ${ev.clientName}`}
                  </p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Period Picker ────────────────────────────────────────────────────────────

function PeriodPicker({ period, onChange, customStart, onCustomStart, customEnd, onCustomEnd }: {
  period: PeriodKey;
  onChange: (p: PeriodKey) => void;
  customStart: string;
  onCustomStart: (v: string) => void;
  customEnd: string;
  onCustomEnd: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {(["today", "month", "custom"] as PeriodKey[]).map(p => (
        <Button key={p} size="sm" variant={period === p ? "default" : "outline"} className="h-7 text-xs px-2.5"
          onClick={() => onChange(p)}>
          {p === "today" ? "День" : p === "month" ? "Месяц" : "Период"}
        </Button>
      ))}
      {period === "custom" && (
        <>
          <Input type="date" value={customStart} onChange={e => onCustomStart(e.target.value)} className="h-7 text-xs w-32" />
          <span className="text-xs text-muted-foreground">—</span>
          <Input type="date" value={customEnd} onChange={e => onCustomEnd(e.target.value)} className="h-7 text-xs w-32" />
        </>
      )}
    </div>
  );
}

// ─── Client Filter ────────────────────────────────────────────────────────────

function ClientFilter({ clients, selected, onToggle }: {
  clients: { id: string; name: string }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  if (!clients.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {clients.map(c => (
        <button key={c.id}
          onClick={() => onToggle(c.id)}
          className={`px-2 py-0.5 rounded-full text-xs border transition-colors ${
            selected.includes(c.id)
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-background border-border text-muted-foreground hover:border-primary/40"
          }`}>
          {c.name}
        </button>
      ))}
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function LawyerDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const [period, setPeriod] = useState<PeriodKey>("month");
  const [customStart, setCustomStart] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [customEnd, setCustomEnd] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedClients, setSelectedClients] = useState<string[]>([]);

  const { startDate, endDate } = useMemo(() => {
    if (period === "today") {
      return { startDate: format(startOfDay(new Date()), "yyyy-MM-dd"), endDate: format(endOfDay(new Date()), "yyyy-MM-dd") };
    }
    if (period === "custom") {
      return { startDate: customStart, endDate: customEnd };
    }
    // month
    return { startDate: format(startOfMonth(new Date()), "yyyy-MM-dd"), endDate: format(endOfMonth(new Date()), "yyyy-MM-dd") };
  }, [period, customStart, customEnd]);

  const statsQuery = useQuery<LawyerStats>({
    queryKey: ["lawyer-stats", startDate, endDate, selectedClients.join(",")],
    queryFn: () => {
      const p = new URLSearchParams({ startDate, endDate });
      if (selectedClients.length) p.set("clientIds", selectedClients.join(","));
      return fetch(`/api/analytics/lawyer-stats?${p}`, { credentials: "include" }).then(r => r.json());
    },
    enabled: !!user?.id,
  });

  const stats = statsQuery.data;
  const loading = statsQuery.isLoading;

  const toggleClient = (id: string) => {
    setSelectedClients(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  };

  const statCards = [
    {
      label: "Новые консультации",
      value: stats?.newCount ?? 0,
      icon: ClipboardList,
      color: "text-blue-600",
      bg: "bg-blue-50",
      onClick: () => navigate("/lawyer/consultations?filter=open"),
    },
    {
      label: "В работе",
      value: stats?.inProgressCount ?? 0,
      icon: Activity,
      color: "text-amber-600",
      bg: "bg-amber-50",
      onClick: () => navigate("/lawyer/consultations?filter=in_progress"),
    },
    {
      label: "Завершено",
      value: stats?.closedCount ?? 0,
      icon: CheckCircle2,
      color: "text-green-600",
      bg: "bg-green-50",
      onClick: () => navigate("/lawyer/consultations?filter=closed"),
    },
    {
      label: "Просрочено",
      value: stats?.overdueCount ?? 0,
      icon: AlertTriangle,
      color: "text-red-600",
      bg: "bg-red-50",
      onClick: () => navigate("/lawyer/consultations?filter=in_progress"),
    },
  ];

  const avgHours = stats?.avgResponseHours ?? 0;
  const totalHours = (stats?.billingByDate ?? []).reduce((s, d) => s + d.hours, 0);
  const totalRevenue = (stats?.billingByDate ?? []).reduce((s, d) => s + d.amount, 0);

  return (
    <AppLayout>
      <div className="flex gap-5 items-start">
        {/* ─── Main content ─── */}
        <div className="flex-1 min-w-0 flex flex-col gap-5">
          <h1 className="text-3xl font-bold tracking-tight">Рабочее пространство</h1>

          {/* ── Stat cards ── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {statCards.map(s => (
              <button key={s.label} onClick={s.onClick}
                className="text-left rounded-xl border bg-card shadow-sm hover:shadow-md hover:border-primary/30 transition-all p-4 flex flex-col gap-2">
                <div className={`inline-flex p-2 rounded-lg ${s.bg}`}>
                  <s.icon className={`h-5 w-5 ${s.color}`} />
                </div>
                {loading ? <Skeleton className="h-8 w-12" /> : (
                  <span className="text-2xl font-bold">{s.value}</span>
                )}
                <span className="text-xs text-muted-foreground leading-tight">{s.label}</span>
              </button>
            ))}
          </div>

          {/* ── Avg response time card ── */}
          <Card>
            <CardContent className="px-5 py-4 flex items-center gap-5">
              <div className="inline-flex p-3 rounded-xl bg-purple-50">
                <Zap className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-0.5">Средняя скорость ответа</p>
                {loading ? <Skeleton className="h-7 w-28" /> : (
                  <p className="text-2xl font-bold">{avgHours > 0 ? fmtHours(avgHours) : "—"}</p>
                )}
                <p className="text-xs text-muted-foreground mt-0.5">
                  от создания консультации до её завершения
                  {stats?.closedCount ? ` · по ${stats.closedCount} завершённым` : ""}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* ── In-progress consultations list ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="text-base">Консультации в работе</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4 flex flex-col gap-2">
              {loading ? (
                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
              ) : !stats?.inProgressConsultations.length ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Нет консультаций в работе</p>
              ) : (
                stats.inProgressConsultations.map(c => (
                  <button key={c.id} onClick={() => navigate(`/lawyer/consultations/${c.id}`)}
                    className="w-full text-left flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/40 hover:border-primary/30 transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{c.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{c.clientName}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      {c.isOverdue ? (
                        <Badge className="text-[10px] bg-red-100 text-red-700 border-red-200 border px-1.5">Просрочено</Badge>
                      ) : c.dueDate ? (
                        <span className="text-[10px] text-muted-foreground">до {fmtShortDate(c.dueDate)}</span>
                      ) : null}
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {/* ── Period + Client filters ── */}
          <Card>
            <CardContent className="px-5 py-4 flex flex-col gap-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-sm font-semibold">Фильтр</span>
                <PeriodPicker
                  period={period} onChange={setPeriod}
                  customStart={customStart} onCustomStart={setCustomStart}
                  customEnd={customEnd} onCustomEnd={setCustomEnd}
                />
              </div>
              {stats?.myClients && stats.myClients.length > 0 && (
                <ClientFilter
                  clients={stats.myClients}
                  selected={selectedClients}
                  onToggle={toggleClient}
                />
              )}
              {selectedClients.length > 0 && (
                <button onClick={() => setSelectedClients([])}
                  className="text-xs text-primary underline underline-offset-2 text-left w-fit">
                  Сбросить фильтр по клиентам
                </button>
              )}
            </CardContent>
          </Card>

          {/* ── Time bar chart ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5 flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Затраченное время</CardTitle>
                {!loading && (
                  <p className="text-2xl font-bold mt-1">{fmtHours(totalHours)}</p>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                <span>Часы из биллинга</span>
              </div>
            </CardHeader>
            <CardContent className="px-2 pb-4">
              {loading ? (
                <Skeleton className="h-40 w-full" />
              ) : !stats?.billingByDate.length ? (
                <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
                  Нет данных за выбранный период
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={stats.billingByDate} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={fmtShortDate} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={(v: number) => [fmtHours(v), "Часов"]}
                      labelFormatter={fmtShortDate}
                    />
                    <Bar dataKey="hours" radius={[4, 4, 0, 0]} fill="hsl(var(--primary))" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* ── Revenue bar chart ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5 flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Выручка по клиентам</CardTitle>
                {!loading && totalRevenue > 0 && (
                  <p className="text-2xl font-bold mt-1">{fmtMoney(totalRevenue)}</p>
                )}
              </div>
            </CardHeader>
            <CardContent className="px-2 pb-4">
              {loading ? (
                <Skeleton className="h-40 w-full" />
              ) : !stats?.billingByClient.length ? (
                <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
                  Нет данных за выбранный период
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={stats.billingByClient} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <XAxis dataKey="clientName" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v / 1000).toFixed(0)}к`} />
                    <Tooltip formatter={(v: number) => [fmtMoney(v), "Выручка"]} />
                    <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                      {stats.billingByClient.map((_, i) => (
                        <Cell key={i} fill={`hsl(${(i * 60 + 200) % 360}, 65%, 55%)`} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* ── Top 3 clients ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="text-base">Топ клиентов</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4 flex flex-col gap-3">
              {loading ? (
                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
              ) : !stats?.topClients.length ? (
                <p className="text-sm text-muted-foreground py-2 text-center">Нет данных</p>
              ) : (
                stats.topClients.map((c, i) => (
                  <div key={c.clientId} className="flex items-center gap-4 p-3 rounded-lg border bg-muted/20">
                    <span className={`text-lg font-bold w-6 text-center ${
                      i === 0 ? "text-amber-500" : i === 1 ? "text-slate-400" : "text-amber-700"
                    }`}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{c.clientName}</p>
                      <p className="text-xs text-muted-foreground">{c.consultationCount} конс.</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-muted-foreground">Ср. скорость</p>
                      <p className="text-sm font-semibold">{c.avgResponseHours > 0 ? fmtHours(c.avgResponseHours) : "—"}</p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* ─── Calendar sidebar ─── */}
        <div className="w-64 shrink-0 flex flex-col gap-3 sticky top-4">
          <CalendarSidebar userId={user?.id ?? ""} />
        </div>
      </div>
    </AppLayout>
  );
}
