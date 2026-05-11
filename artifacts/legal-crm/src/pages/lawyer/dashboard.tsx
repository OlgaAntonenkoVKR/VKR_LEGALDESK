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
  Plus, ChevronLeft, ChevronRight, Clock, X,
} from "lucide-react";
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, subDays } from "date-fns";
import { ru } from "date-fns/locale";

// ─── Types ───────────────────────────────────────────────────────────────────

interface LawyerStats {
  newCount: number;
  inProgressCount: number;
  closedCount: number;
  overdueCount: number;
  avgResponseHours: number;
  avgByClient: { clientId: string; clientName: string; avgHours: number; closedCount: number }[];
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

// ─── useBlockFilter hook ──────────────────────────────────────────────────────

function useBlockFilter() {
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [customStart, setCustomStart] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [customEnd, setCustomEnd] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedClients, setSelectedClients] = useState<string[]>([]);

  const { startDate, endDate } = useMemo(() => {
    if (period === "today") {
      return {
        startDate: format(startOfDay(new Date()), "yyyy-MM-dd"),
        endDate: format(endOfDay(new Date()), "yyyy-MM-dd"),
      };
    }
    if (period === "custom") return { startDate: customStart, endDate: customEnd };
    return {
      startDate: format(startOfMonth(new Date()), "yyyy-MM-dd"),
      endDate: format(endOfMonth(new Date()), "yyyy-MM-dd"),
    };
  }, [period, customStart, customEnd]);

  const toggleClient = (id: string) =>
    setSelectedClients(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);

  const clientsKey = selectedClients.join(",");

  return { period, setPeriod, customStart, setCustomStart, customEnd, setCustomEnd, selectedClients, toggleClient, setSelectedClients, startDate, endDate, clientsKey };
}

// ─── BlockFilters component ───────────────────────────────────────────────────

function BlockFilters({ filter, clients }: {
  filter: ReturnType<typeof useBlockFilter>;
  clients: { id: string; name: string }[];
}) {
  const { period, setPeriod, customStart, setCustomStart, customEnd, setCustomEnd, selectedClients, toggleClient, setSelectedClients } = filter;

  return (
    <div className="flex flex-col gap-2 mt-1">
      {/* Period row */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {(["today", "month", "custom"] as PeriodKey[]).map(p => (
          <button key={p}
            onClick={() => setPeriod(p)}
            className={`px-2.5 py-0.5 rounded-md text-xs font-medium border transition-colors ${
              period === p
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-border text-muted-foreground hover:border-primary/40"
            }`}>
            {p === "today" ? "День" : p === "month" ? "Месяц" : "Период"}
          </button>
        ))}
        {period === "custom" && (
          <>
            <Input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
              className="h-6 text-xs w-28 px-1.5" />
            <span className="text-xs text-muted-foreground">—</span>
            <Input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
              className="h-6 text-xs w-28 px-1.5" />
          </>
        )}
      </div>
      {/* Client chips */}
      {clients.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {clients.map(c => (
            <button key={c.id}
              onClick={() => toggleClient(c.id)}
              className={`px-2 py-0 rounded-full text-[11px] border transition-colors leading-5 ${
                selectedClients.includes(c.id)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background border-border text-muted-foreground hover:border-primary/40"
              }`}>
              {c.name}
            </button>
          ))}
          {selectedClients.length > 0 && (
            <button onClick={() => setSelectedClients([])}
              className="px-2 py-0 rounded-full text-[11px] text-primary border border-primary/30 hover:bg-primary/5 leading-5">
              Сбросить
            </button>
          )}
        </div>
      )}
    </div>
  );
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

  const year = calDate.getFullYear();
  const month = calDate.getMonth();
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

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startPad = (firstDay.getDay() + 6) % 7;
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
          <div className="grid grid-cols-7 mb-1">
            {["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(d => (
              <div key={d} className="text-center text-[10px] text-muted-foreground font-medium py-1">{d}</div>
            ))}
          </div>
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
              <Input placeholder="Название события" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="h-8 text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <Input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} className="h-8 text-xs" />
                <Input type="time" value={newEndTime} onChange={e => setNewEndTime(e.target.value)} className="h-8 text-xs" />
              </div>
              <Input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className="h-8 text-xs" />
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

// ─── Main Dashboard ───────────────────────────────────────────────────────────

function useLawyerStats(params: { startDate: string; endDate: string; clientsKey: string }) {
  return useQuery<LawyerStats>({
    queryKey: ["lawyer-stats", params.startDate, params.endDate, params.clientsKey],
    queryFn: () => {
      const p = new URLSearchParams({ startDate: params.startDate, endDate: params.endDate });
      if (params.clientsKey) p.set("clientIds", params.clientsKey);
      return fetch(`/api/analytics/lawyer-stats?${p}`, { credentials: "include" }).then(r => r.json());
    },
  });
}

export default function LawyerDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  // Independent filter state for each analytics block
  const avgFilter = useBlockFilter();
  const timeFilter = useBlockFilter();
  const revenueFilter = useBlockFilter();

  // Main query (current month, all clients) — for counts, in-progress, top-clients, myClients
  const mainQuery = useLawyerStats({
    startDate: format(startOfMonth(new Date()), "yyyy-MM-dd"),
    endDate: format(endOfMonth(new Date()), "yyyy-MM-dd"),
    clientsKey: "",
  });

  // Per-block queries
  const avgQuery = useLawyerStats({ startDate: avgFilter.startDate, endDate: avgFilter.endDate, clientsKey: avgFilter.clientsKey });
  const timeQuery = useLawyerStats({ startDate: timeFilter.startDate, endDate: timeFilter.endDate, clientsKey: timeFilter.clientsKey });
  const revenueQuery = useLawyerStats({ startDate: revenueFilter.startDate, endDate: revenueFilter.endDate, clientsKey: revenueFilter.clientsKey });

  const main = mainQuery.data;
  const mainLoading = mainQuery.isLoading;

  // myClients always from main query
  const myClients = main?.myClients ?? [];

  const totalHours = (timeQuery.data?.billingByDate ?? []).reduce((s, d) => s + d.hours, 0);
  const totalRevenue = (revenueQuery.data?.billingByClient ?? []).reduce((s, d) => s + d.amount, 0);

  const statCards = [
    {
      label: "Новые консультации",
      value: main?.newCount ?? 0,
      icon: ClipboardList,
      color: "text-blue-600",
      bg: "bg-blue-50",
      onClick: () => navigate("/lawyer/consultations?filter=open"),
    },
    {
      label: "В работе",
      value: main?.inProgressCount ?? 0,
      icon: Activity,
      color: "text-amber-600",
      bg: "bg-amber-50",
      onClick: () => navigate("/lawyer/consultations?filter=in_progress"),
    },
    {
      label: "Завершено",
      value: main?.closedCount ?? 0,
      icon: CheckCircle2,
      color: "text-green-600",
      bg: "bg-green-50",
      onClick: () => navigate("/lawyer/consultations?filter=closed"),
    },
    {
      label: "Просрочено",
      value: main?.overdueCount ?? 0,
      icon: AlertTriangle,
      color: "text-red-600",
      bg: "bg-red-50",
      onClick: () => navigate("/lawyer/consultations?filter=in_progress"),
    },
  ];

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
                {mainLoading ? <Skeleton className="h-8 w-12" /> : (
                  <span className="text-2xl font-bold">{s.value}</span>
                )}
                <span className="text-xs text-muted-foreground leading-tight">{s.label}</span>
              </button>
            ))}
          </div>

          {/* ── In-progress consultations list ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="text-base">Консультации в работе</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4 flex flex-col gap-2">
              {mainLoading ? (
                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
              ) : !main?.inProgressConsultations?.length ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Нет консультаций в работе</p>
              ) : (
                main.inProgressConsultations.map(c => (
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

          {/* ── Avg response time card ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="inline-flex p-1.5 rounded-lg bg-purple-50">
                      <Zap className="h-4 w-4 text-purple-600" />
                    </div>
                    <CardTitle className="text-base">Средняя скорость ответа</CardTitle>
                  </div>
                  {avgQuery.isLoading ? <Skeleton className="h-8 w-32 mt-1" /> : (
                    <p className="text-3xl font-bold mt-1">
                      {(avgQuery.data?.avgResponseHours ?? 0) > 0 ? fmtHours(avgQuery.data!.avgResponseHours) : "—"}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">
                    от создания до закрытия консультации
                    {avgQuery.data?.avgByClient?.length
                      ? ` · ${avgQuery.data.avgByClient.reduce((s, c) => s + c.closedCount, 0)} завершённых`
                      : ""}
                  </p>
                </div>
              </div>
              <BlockFilters filter={avgFilter} clients={myClients} />
            </CardHeader>
            <CardContent className="px-2 pb-4">
              {avgQuery.isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : !avgQuery.data?.avgByClient?.length ? (
                <div className="h-20 flex items-center justify-center text-sm text-muted-foreground">
                  Нет завершённых консультаций за выбранный период
                </div>
              ) : avgQuery.data.avgByClient.length === 1 ? null : (
                <ResponsiveContainer width="100%" height={120}>
                  <BarChart data={avgQuery.data.avgByClient} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <XAxis dataKey="clientName" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${v.toFixed(0)}ч`} />
                    <Tooltip formatter={(v: number) => [fmtHours(v), "Ср. время"]} />
                    <Bar dataKey="avgHours" radius={[4, 4, 0, 0]}>
                      {avgQuery.data.avgByClient.map((_, i) => (
                        <Cell key={i} fill={`hsl(${(i * 80 + 260) % 360}, 60%, 55%)`} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* ── Time bar chart ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <CardTitle className="text-base">Затраченное время</CardTitle>
                  </div>
                  {timeQuery.isLoading ? <Skeleton className="h-8 w-24 mt-1" /> : (
                    <p className="text-3xl font-bold mt-1">{fmtHours(totalHours)}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">Часы из биллинга</p>
                </div>
              </div>
              <BlockFilters filter={timeFilter} clients={myClients} />
            </CardHeader>
            <CardContent className="px-2 pb-4">
              {timeQuery.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : !timeQuery.data?.billingByDate.length ? (
                <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
                  Нет данных за выбранный период
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={timeQuery.data.billingByDate} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={fmtShortDate} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v: number) => [fmtHours(v), "Часов"]} labelFormatter={fmtShortDate} />
                    <Bar dataKey="hours" radius={[4, 4, 0, 0]} fill="hsl(var(--primary))" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* ── Revenue bar chart ── */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base mb-1">Выручка по клиентам</CardTitle>
                  {revenueQuery.isLoading ? <Skeleton className="h-8 w-32 mt-1" /> : (
                    totalRevenue > 0
                      ? <p className="text-3xl font-bold mt-1">{fmtMoney(totalRevenue)}</p>
                      : <p className="text-sm text-muted-foreground mt-1">Нет данных</p>
                  )}
                </div>
              </div>
              <BlockFilters filter={revenueFilter} clients={myClients} />
            </CardHeader>
            <CardContent className="px-2 pb-4">
              {revenueQuery.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : !revenueQuery.data?.billingByClient.length ? (
                <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
                  Нет данных за выбранный период
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={revenueQuery.data.billingByClient} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <XAxis dataKey="clientName" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v / 1000).toFixed(0)}к`} />
                    <Tooltip formatter={(v: number) => [fmtMoney(v), "Выручка"]} />
                    <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                      {revenueQuery.data.billingByClient.map((_, i) => (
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
              {mainLoading ? (
                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
              ) : !main?.topClients?.length ? (
                <p className="text-sm text-muted-foreground py-2 text-center">Нет данных</p>
              ) : (
                main.topClients.map((c, i) => (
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
