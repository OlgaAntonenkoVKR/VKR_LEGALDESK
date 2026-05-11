import { useState, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetCurrentBilling, useListBillingEntries } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, Clock, TrendingUp, Download, CheckCircle2, AlertCircle } from "lucide-react";

interface BillingEntry {
  id: string;
  clientId: string;
  consultationId: string | null;
  lawyerId: string;
  description: string;
  hours: number;
  amount: number;
  date: string;
  month: string;
  createdAt: string;
  lawyerName: string | null;
}

interface HistoryPeriod {
  id: string;
  clientId: string;
  month: string;
  hoursSpent: number;
  amount: number;
  isClosed: boolean;
  closingDocumentUrl: string | null;
  createdAt: string;
}

function formatMoney(n: number) {
  return n.toLocaleString("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
}

function formatHours(h: number) {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  if (hrs === 0) return `${mins} мин`;
  if (mins === 0) return `${hrs} ч`;
  return `${hrs} ч ${mins} мин`;
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
}

function monthLabel(m: string) {
  const [year, month] = m.split("-");
  const d = new Date(Number(year), Number(month) - 1, 1);
  return d.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
}

function generatePast18Months() {
  const months: string[] = [];
  const now = new Date();
  for (let i = 0; i < 18; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toISOString().substring(0, 7));
  }
  return months;
}

export default function ClientBilling() {
  const [periodMode, setPeriodMode] = useState<"all" | "current" | "month" | "custom">("all");
  const [filterMonth, setFilterMonth] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd]   = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloadingAct, setDownloadingAct] = useState(false);

  const { data: currentBilling } = useGetCurrentBilling({});
  const { data: rawEntries, isLoading: entriesLoading } = useListBillingEntries({});
  const { data: rawHistory, isLoading: historyLoading } = useQuery<HistoryPeriod[]>({
    queryKey: ["client-billing-history"],
    queryFn: () =>
      fetch("/api/billing/history", { credentials: "include" })
        .then(r => r.json())
        .then(d => Array.isArray(d) ? d.map((p: any) => ({ ...p, hoursSpent: Number(p.hoursSpent), amount: Number(p.amount) })) : []),
  });

  const clientId = currentBilling?.clientId ?? undefined;

  const today = new Date().toISOString().substring(0, 10);
  const currentMonth = today.substring(0, 7);
  const currentMonthStart = currentMonth + "-01";

  const allEntries: BillingEntry[] = useMemo(() => {
    const arr = (rawEntries as any)?.items ?? rawEntries;
    if (!Array.isArray(arr)) return [];
    return arr.map((e: any) => ({ ...e, hours: Number(e.hours), amount: Number(e.amount) }));
  }, [rawEntries]);

  const history: HistoryPeriod[] = useMemo(() => {
    if (!Array.isArray(rawHistory)) return [];
    return (rawHistory as any[]).map(p => ({ ...p, hoursSpent: Number(p.hoursSpent), amount: Number(p.amount) }));
  }, [rawHistory]);

  const filteredEntries = useMemo(() => {
    if (periodMode === "current") {
      return allEntries.filter(e => e.date >= currentMonthStart && e.date <= today);
    }
    if (periodMode === "month" && filterMonth !== "all") {
      return allEntries.filter(e => e.month === filterMonth);
    }
    if (periodMode === "custom" && (customStart || customEnd)) {
      return allEntries.filter(e => {
        if (customStart && e.date < customStart) return false;
        if (customEnd && e.date > customEnd) return false;
        return true;
      });
    }
    return allEntries;
  }, [allEntries, periodMode, filterMonth, customStart, customEnd, currentMonthStart, today]);

  const totalHours  = filteredEntries.reduce((s, e) => s + e.hours, 0);
  const totalAmount = filteredEntries.reduce((s, e) => s + e.amount, 0);
  const totalWithVat = Math.round(totalAmount * 1.22);

  const byMonth = useMemo(() => {
    const map = new Map<string, BillingEntry[]>();
    for (const e of [...filteredEntries].sort((a, b) => b.date.localeCompare(a.date))) {
      if (!map.has(e.month)) map.set(e.month, []);
      map.get(e.month)!.push(e);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const past18Months = generatePast18Months();

  const hasFilter = periodMode !== "all";

  function clearFilter() {
    setPeriodMode("all");
    setFilterMonth("all");
    setCustomStart("");
    setCustomEnd("");
  }

  function buildDateParams() {
    const p = new URLSearchParams();
    if (clientId) p.set("clientId", clientId);
    if (periodMode === "current") {
      p.set("startDate", currentMonthStart);
      p.set("endDate", today);
    } else if (periodMode === "custom") {
      if (customStart) p.set("startDate", customStart);
      if (customEnd)   p.set("endDate", customEnd);
    } else if (periodMode === "month" && filterMonth !== "all") {
      p.set("startDate", filterMonth + "-01");
      const [y, m] = filterMonth.split("-").map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      p.set("endDate", filterMonth + "-" + String(lastDay).padStart(2, "0"));
    }
    return p;
  }

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await fetch(`/api/billing/download?${buildDateParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "billing.docx";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Ошибка при скачивании документа");
    } finally {
      setDownloading(false);
    }
  }

  async function handleDownloadAct() {
    setDownloadingAct(true);
    try {
      const res = await fetch(`/api/billing/download-act?${buildDateParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "act.docx";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Ошибка при скачивании акта");
    } finally {
      setDownloadingAct(false);
    }
  }

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Биллинг</h1>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={handleDownload}
              disabled={downloading || filteredEntries.length === 0}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              {downloading ? "Генерация..." : "Скачать биллинг (.docx)"}
            </Button>
            <Button
              variant="outline"
              onClick={handleDownloadAct}
              disabled={downloadingAct || filteredEntries.length === 0}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              {downloadingAct ? "Генерация..." : "Скачать акт (.docx)"}
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="px-4 py-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex flex-col gap-1.5 min-w-[180px]">
                <label className="text-xs font-medium text-muted-foreground">Период</label>
                <Select value={periodMode} onValueChange={v => { setPeriodMode(v as any); setFilterMonth("all"); }}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Все периоды</SelectItem>
                    <SelectItem value="current">Текущий месяц</SelectItem>
                    <SelectItem value="month">По месяцу</SelectItem>
                    <SelectItem value="custom">Произвольный</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {periodMode === "month" && (
                <div className="flex flex-col gap-1.5 min-w-[200px]">
                  <label className="text-xs font-medium text-muted-foreground">Месяц</label>
                  <Select value={filterMonth} onValueChange={setFilterMonth}>
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue placeholder="Выберите месяц" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Все месяцы</SelectItem>
                      {past18Months.map(m => (
                        <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {periodMode === "custom" && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-muted-foreground">С даты</label>
                    <Input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="h-9 text-sm w-40" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-muted-foreground">По дату</label>
                    <Input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="h-9 text-sm w-40" />
                  </div>
                </>
              )}

              {hasFilter && (
                <Button variant="ghost" size="sm" className="h-9 text-muted-foreground mt-auto" onClick={clearFilter}>
                  Сбросить
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                {hasFilter ? "Итого (фильтр)" : "Всего"}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {entriesLoading ? <Skeleton className="h-7 w-28" /> :
                <p className="text-2xl font-bold">{formatMoney(totalAmount)}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Часов
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {entriesLoading ? <Skeleton className="h-7 w-20" /> :
                <p className="text-2xl font-bold">{formatHours(totalHours)}</p>}
            </CardContent>
          </Card>

          <Card className="col-span-2 md:col-span-1">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Итого с НДС
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {entriesLoading ? <Skeleton className="h-7 w-28" /> : (
                <p className="text-2xl font-bold">{formatMoney(totalWithVat)}</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Entries grouped by month */}
        {entriesLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map(i => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center text-muted-foreground gap-3">
            <CreditCard className="h-10 w-10 opacity-20" />
            <p className="font-medium">Нет записей за выбранный период</p>
            {hasFilter && <Button variant="outline" size="sm" onClick={clearFilter}>Сбросить фильтр</Button>}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Детализация</h2>
            {byMonth.map(([month, items]) => {
              const mHours  = items.reduce((s, e) => s + e.hours, 0);
              const mAmount = items.reduce((s, e) => s + e.amount, 0);
              const isCurrentMonth = month === currentMonth;
              return (
                <Card key={month}>
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-base capitalize">{monthLabel(month)}</CardTitle>
                        {isCurrentMonth && (
                          <Badge variant="outline" className="text-xs text-primary border-primary/30">
                            Текущий
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <span>{formatHours(mHours)}</span>
                        <Badge variant="secondary" className="font-semibold text-sm">
                          {formatMoney(mAmount)}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <div className="divide-y">
                      {items.map(e => (
                        <div key={e.id} className="py-3 flex items-center justify-between gap-4">
                          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{e.description}</p>
                            <div className="flex gap-2 text-xs text-muted-foreground flex-wrap">
                              <span>{formatDate(e.date)}</span>
                              {e.lawyerName && <span>· {e.lawyerName}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-xs text-muted-foreground">{formatHours(e.hours)}</span>
                            <span className="text-sm font-semibold">{formatMoney(e.amount)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Monthly history from billing periods */}
        {!historyLoading && history.length > 0 && (
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold">История платежей</h2>
            <Card>
              <CardContent className="px-4 py-0">
                <div className="divide-y">
                  {[...history]
                    .sort((a, b) => b.month.localeCompare(a.month))
                    .map(p => (
                      <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {p.isClosed ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium capitalize">{monthLabel(p.month)}</p>
                            <p className="text-xs text-muted-foreground">{formatHours(p.hoursSpent)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-semibold">{formatMoney(p.amount)}</span>
                          <Badge
                            variant={p.isClosed ? "secondary" : "outline"}
                            className={p.isClosed
                              ? "bg-green-100 text-green-800 border-green-200 dark:bg-green-950/40 dark:text-green-300"
                              : "text-amber-700 border-amber-300 dark:text-amber-400"}
                          >
                            {p.isClosed ? "Оплачено" : "Ожидает оплаты"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
        {historyLoading && (
          <div className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
