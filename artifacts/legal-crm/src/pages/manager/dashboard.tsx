import { useState, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  MessageSquare, Clock, CheckCircle, AlertTriangle,
  TrendingUp, Users, CalendarDays, ChevronLeft, ChevronRight,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { useListEvents, useListClients } from "@workspace/api-client-react";
import {
  format, startOfMonth, subMonths, addMonths,
  getDay, getDaysInMonth, isToday, isSameMonth,
} from "date-fns";
import { ru } from "date-fns/locale";

interface ManagerStats {
  newCount: number;
  inProgressCount: number;
  closedCount: number;
  overdueCount: number;
  avgResponseHours: number;
  perLawyerAvg: {
    lawyerId: string;
    lawyerName: string;
    lawyerEmail: string;
    avgHours: number;
    closedCount: number;
    inProgressCount: number;
    overdueCount: number;
  }[];
  billingByClient: {
    clientId: string;
    clientName: string;
    hours: number;
    amount: number;
    consultationCount: number;
  }[];
}

type Period = "month" | "quarter" | "half" | "year";
const PERIOD_LABELS: Record<Period, string> = {
  month: "Месяц", quarter: "Квартал", half: "Полгода", year: "Год",
};

function periodDates(p: Period): { startDate: string; endDate: string } {
  const now = new Date();
  const end = now.toISOString().substring(0, 10);
  let start: Date;
  if (p === "month") start = startOfMonth(now);
  else if (p === "quarter") start = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  else if (p === "half") start = new Date(now.getFullYear(), now.getMonth() >= 6 ? 6 : 0, 1);
  else start = new Date(now.getFullYear(), 0, 1);
  return { startDate: start.toISOString().substring(0, 10), endDate: end };
}

function formatMoney(n: number) {
  return n.toLocaleString("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
}
function formatHours(h: number) {
  if (!h) return "—";
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  if (hrs === 0) return `${mins} мин`;
  if (mins === 0) return `${hrs} ч`;
  return `${hrs} ч ${mins} мин`;
}

function StatCard({ title, value, icon: Icon, colorClass, href }: {
  title: string; value: number; icon: React.ElementType; colorClass: string; href?: string;
}) {
  const content = (
    <Card className={href ? "hover:shadow-md transition-shadow cursor-pointer" : ""}>
      <CardHeader className="pb-1 pt-4 px-4">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          <Icon className={`h-4 w-4 ${colorClass}`} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <p className={`text-3xl font-bold ${colorClass}`}>{value}</p>
      </CardContent>
    </Card>
  );
  if (href) return <Link href={href}>{content}</Link>;
  return content;
}

function MiniCalendar({ events }: { events: any[] }) {
  const [calMonth, setCalMonth] = useState(new Date());
  const days = getDaysInMonth(calMonth);
  const firstDay = (getDay(startOfMonth(calMonth)) + 6) % 7;

  const eventsByDay = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const ev of events ?? []) {
      const d = ev.startTime?.substring(0, 10);
      if (d && isSameMonth(new Date(d), calMonth)) {
        if (!map.has(d)) map.set(d, []);
        map.get(d)!.push(ev);
      }
    }
    return map;
  }, [events, calMonth]);

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const todayEvs = eventsByDay.get(todayStr) ?? [];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold capitalize">
          {format(calMonth, "LLLL yyyy", { locale: ru })}
        </span>
        <div className="flex gap-0.5">
          <Button variant="ghost" size="icon" className="h-6 w-6"
            onClick={() => setCalMonth(subMonths(calMonth, 1))}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6"
            onClick={() => setCalMonth(addMonths(calMonth, 1))}>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-0 text-center">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(d => (
          <div key={d} className="text-[10px] font-medium text-muted-foreground py-1">{d}</div>
        ))}
        {Array(firstDay).fill(null).map((_, i) => <div key={`e${i}`} />)}
        {Array(days).fill(null).map((_, i) => {
          const dayNum = i + 1;
          const dateStr = `${format(calMonth, "yyyy-MM")}-${String(dayNum).padStart(2, "0")}`;
          const dayEvents = eventsByDay.get(dateStr) ?? [];
          const today = isToday(new Date(calMonth.getFullYear(), calMonth.getMonth(), dayNum));
          return (
            <div key={dayNum} className={`relative flex flex-col items-center py-1 rounded text-xs leading-none ${today ? "bg-primary text-primary-foreground font-bold" : ""}`}>
              <span>{dayNum}</span>
              {dayEvents.length > 0 && (
                <span className={`mt-0.5 h-1 w-1 rounded-full ${today ? "bg-primary-foreground" : "bg-primary"}`} />
              )}
            </div>
          );
        })}
      </div>
      {todayEvs.length > 0 && (
        <div className="mt-1 space-y-1">
          <p className="text-xs font-medium text-muted-foreground">Сегодня</p>
          {todayEvs.slice(0, 3).map((ev: any) => (
            <div key={ev.id} className="text-xs bg-primary/10 text-primary rounded px-2 py-1 truncate">
              {ev.title}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ManagerDashboard() {
  const [period, setPeriod] = useState<Period>("month");
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const { startDate, endDate } = periodDates(period);
  const { data: clientsData } = useListClients();

  const clientsKey = selectedClients.join(",");
  const toggleClient = (id: string) =>
    setSelectedClients(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);

  const queryUrl = useMemo(() => {
    const p = new URLSearchParams({ startDate, endDate });
    if (clientsKey) p.set("clientIds", clientsKey);
    return `/api/analytics/manager-stats?${p}`;
  }, [startDate, endDate, clientsKey]);

  const { data: stats, isLoading } = useQuery<ManagerStats>({
    queryKey: ["manager-stats", startDate, endDate, clientsKey],
    queryFn: () => fetch(queryUrl, { credentials: "include" }).then(r => r.json()),
    refetchInterval: 60000,
  });

  const { data: events } = useListEvents();

  const totalRevenue = (stats?.billingByClient ?? []).reduce((s, c) => s + c.amount, 0);
  const totalHoursAll = (stats?.billingByClient ?? []).reduce((s, c) => s + c.hours, 0);

  const avgBarData = stats?.perLawyerAvg
    .filter(l => l.avgHours > 0)
    .map(l => ({
      name: l.lawyerName.split(" ")[0],
      hours: Math.round(l.avgHours * 10) / 10,
    })) ?? [];

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Дашборд</h1>
          <div className="flex gap-1.5 flex-wrap">
            {(["month", "quarter", "half", "year"] as Period[]).map(p => (
              <Button key={p} variant={period === p ? "default" : "outline"} size="sm"
                onClick={() => setPeriod(p)}>
                {PERIOD_LABELS[p]}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid xl:grid-cols-[1fr_220px] gap-6 items-start">
          <div className="flex flex-col gap-6">
            {/* Stat cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {isLoading ? (
                Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
              ) : (
                <>
                  <StatCard title="Новые" value={stats?.newCount ?? 0} icon={MessageSquare}
                    colorClass="text-blue-600" href="/manager/consultations?filter=open" />
                  <StatCard title="В работе" value={stats?.inProgressCount ?? 0} icon={Clock}
                    colorClass="text-amber-600" href="/manager/consultations?filter=in_progress" />
                  <StatCard title="Завершено" value={stats?.closedCount ?? 0} icon={CheckCircle}
                    colorClass="text-green-600" href="/manager/consultations?filter=closed" />
                  <StatCard title="Просрочено" value={stats?.overdueCount ?? 0} icon={AlertTriangle}
                    colorClass={stats?.overdueCount ? "text-red-600" : "text-muted-foreground"} />
                </>
              )}
            </div>

            {/* Revenue block */}
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-600" /> Выручка по клиентам
                  </CardTitle>
                  {!isLoading && (
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <span>{formatMoney(totalRevenue)}</span>
                      <span>·</span>
                      <span>{formatHours(totalHoursAll)}</span>
                    </div>
                  )}
                </div>
                {(clientsData as any)?.items?.length > 1 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(clientsData as any).items.map((c: any) => (
                      <button key={c.id} onClick={() => toggleClient(c.id)}
                        className={`px-2 py-0 rounded-full text-[11px] border transition-colors leading-5 ${
                          selectedClients.includes(c.id)
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background border-border text-muted-foreground hover:border-primary/40"
                        }`}>
                        {c.companyName}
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
              </CardHeader>
              <CardContent className="px-4 pb-4">
                {isLoading ? (
                  <div className="space-y-2">
                    {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
                  </div>
                ) : !stats?.billingByClient.length ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">Нет данных за период</p>
                ) : (
                  <div className="divide-y">
                    {stats.billingByClient.map(c => (
                      <Link key={c.clientId} href={`/manager/clients/${c.clientId}`}>
                        <div className="py-2.5 flex items-center justify-between gap-4 hover:bg-muted/50 px-1 -mx-1 rounded cursor-pointer">
                          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{c.clientName || "—"}</p>
                            <p className="text-xs text-muted-foreground">
                              {c.consultationCount} конс. · {formatHours(c.hours)}
                            </p>
                          </div>
                          <span className="text-sm font-semibold shrink-0">{formatMoney(c.amount)}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Avg response bar chart */}
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Clock className="h-4 w-4 text-blue-600" /> Среднее время ответа
                  </CardTitle>
                  {!isLoading && stats?.avgResponseHours ? (
                    <Badge variant="secondary" className="font-semibold">
                      Отдел: {formatHours(stats.avgResponseHours)}
                    </Badge>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                {isLoading ? (
                  <Skeleton className="h-40 w-full" />
                ) : avgBarData.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">
                    Нет закрытых консультаций за период
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={avgBarData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} unit=" ч" />
                      <Tooltip formatter={(v: any) => [`${v} ч`, "Среднее"]} />
                      <Bar dataKey="hours" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Lawyers block */}
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Users className="h-4 w-4 text-purple-600" /> Юристы
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                {isLoading ? (
                  <div className="space-y-3">
                    {[0, 1, 2].map(i => <Skeleton key={i} className="h-14 w-full" />)}
                  </div>
                ) : !stats?.perLawyerAvg.length ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">Нет юристов</p>
                ) : (
                  <div className="divide-y">
                    {stats.perLawyerAvg.map(l => (
                      <div key={l.lawyerId} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{l.lawyerName}</p>
                          <p className="text-xs text-muted-foreground truncate">{l.lawyerEmail}</p>
                        </div>
                        <div className="flex items-center gap-2 text-xs shrink-0 flex-wrap justify-end">
                          {l.inProgressCount > 0 && (
                            <span className="text-amber-600 font-medium">{l.inProgressCount} в работе</span>
                          )}
                          {l.closedCount > 0 && (
                            <span className="text-green-600 font-medium">{l.closedCount} закрыто</span>
                          )}
                          {l.overdueCount > 0 && (
                            <span className="text-red-600 font-medium">{l.overdueCount} просрочено</span>
                          )}
                          {l.avgHours > 0 && (
                            <Badge variant="outline" className="text-xs">{formatHours(l.avgHours)}</Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Calendar sidebar */}
          <div className="flex flex-col gap-3 sticky top-4">
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-primary" /> Календарь
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-4">
                <MiniCalendar events={events ?? []} />
              </CardContent>
            </Card>
            <Link href="/manager/calendar">
              <Button variant="outline" size="sm" className="w-full">Открыть календарь</Button>
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
