import { useState, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useListClients, useListEmployees } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, Clock, TrendingUp, Download, Filter } from "lucide-react";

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
  lawyerRole?: string | null;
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

export default function LawyerBilling() {
  const { user } = useAuth();
  const { data: clientsData } = useListClients();
  const { data: employees } = useListEmployees();
  const [filterLawyerId, setFilterLawyerId] = useState("me");

  const { data: allEntriesRaw } = useQuery<BillingEntry[]>({
    queryKey: ["billing-all-contributors"],
    queryFn: () => fetch("/api/billing/entries", { credentials: "include" }).then(r => r.json()),
    staleTime: 120000,
  });
  const managersInBilling = useMemo(() => {
    const seen = new Map<string, string>();
    for (const e of Array.isArray(allEntriesRaw) ? allEntriesRaw : []) {
      if (e.lawyerId && e.lawyerRole === "manager" && e.lawyerName) {
        seen.set(e.lawyerId, e.lawyerName);
      }
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [allEntriesRaw]);
  const [filterClientId, setFilterClientId] = useState("all");
  const [periodMode, setPeriodMode] = useState<"all" | "current" | "month" | "custom">("all");
  const [filterMonth, setFilterMonth] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloadingAct, setDownloadingAct] = useState(false);

  const todayStr = new Date().toISOString().substring(0, 10);
  const currentMonthStr = todayStr.substring(0, 7);

  const resolvedLawyerId = filterLawyerId === "me" ? (user?.id ?? "") : filterLawyerId === "all" ? "" : filterLawyerId;

  const params = new URLSearchParams();
  if (resolvedLawyerId) params.set("lawyerId", resolvedLawyerId);
  if (filterClientId !== "all") params.set("clientId", filterClientId);
  if (periodMode === "current") params.set("month", currentMonthStr);
  else if (periodMode === "month" && filterMonth !== "all") params.set("month", filterMonth);

  const { data: rawEntries, isLoading } = useQuery<BillingEntry[]>({
    queryKey: ["lawyer-billing-entries", resolvedLawyerId, filterClientId, periodMode, filterMonth],
    queryFn: () =>
      fetch(`/api/billing/entries?${params}`, { credentials: "include" }).then(r => r.json()),
    enabled: !!user?.id,
  });
  const entries = Array.isArray(rawEntries) ? rawEntries : [];

  const filteredEntries = periodMode === "custom" && (customStart || customEnd)
    ? entries.filter(e => {
        if (customStart && e.date < customStart) return false;
        if (customEnd && e.date > customEnd) return false;
        return true;
      })
    : periodMode === "current"
    ? entries.filter(e => e.date <= todayStr)
    : entries;

  const totalHours = filteredEntries.reduce((s, e) => s + Number(e.hours), 0);
  const totalAmount = filteredEntries.reduce((s, e) => s + Number(e.amount), 0);
  const totalWithVat = totalAmount * 1.22;

  const byMonth = new Map<string, BillingEntry[]>();
  for (const e of [...filteredEntries].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!byMonth.has(e.month)) byMonth.set(e.month, []);
    byMonth.get(e.month)!.push(e);
  }
  const months = [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  const past18Months = generatePast18Months();
  const hasFilters = filterLawyerId !== "me" || filterClientId !== "all" || periodMode !== "all";

  function buildDateParams() {
    const p = new URLSearchParams();
    if (filterClientId !== "all") p.set("clientId", filterClientId);
    if (periodMode === "custom") {
      if (customStart) p.set("startDate", customStart);
      if (customEnd) p.set("endDate", customEnd);
    } else if (periodMode === "current") {
      p.set("startDate", currentMonthStr + "-01");
      p.set("endDate", todayStr);
    } else if (periodMode === "month" && filterMonth !== "all") {
      p.set("startDate", filterMonth + "-01");
      const [y, m] = filterMonth.split("-").map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      p.set("endDate", filterMonth + "-" + String(lastDay).padStart(2, "0"));
    }
    if (resolvedLawyerId) p.set("lawyerId", resolvedLawyerId);
    return p;
  }

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`/api/billing/download?${buildDateParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Ошибка скачивания");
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
  };

  const handleDownloadAct = async () => {
    setDownloadingAct(true);
    try {
      const res = await fetch(`/api/billing/download-act?${buildDateParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Ошибка скачивания");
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
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Мой биллинг</h1>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={handleDownload}
              disabled={downloading || filteredEntries.length === 0 || filterClientId === "all"}
              title={filterClientId === "all" ? "Выберите конкретного клиента для формирования биллинга" : undefined}
            >
              <Download className="mr-2 h-4 w-4" />
              {downloading ? "Генерация..." : "Скачать биллинг (.docx)"}
            </Button>
            <Button
              variant="outline"
              onClick={handleDownloadAct}
              disabled={downloadingAct || filteredEntries.length === 0 || filterClientId === "all"}
              title={filterClientId === "all" ? "Выберите конкретного клиента для формирования акта" : undefined}
            >
              <Download className="mr-2 h-4 w-4" />
              {downloadingAct ? "Генерация..." : "Скачать акт (.docx)"}
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Filter className="h-4 w-4" /> Фильтры
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex flex-col gap-1.5 min-w-[160px]">
                <label className="text-xs font-medium text-muted-foreground">Юрист</label>
                <Select value={filterLawyerId} onValueChange={setFilterLawyerId}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="me">Только я</SelectItem>
                    <SelectItem value="all">Все юристы</SelectItem>
                    {employees?.filter((e: any) => e.userId && e.userId !== user?.id).map((e: any) => (
                      <SelectItem key={e.userId} value={e.userId}>{e.fullName}</SelectItem>
                    ))}
                    {managersInBilling.map(m => (
                      <SelectItem key={m.id} value={m.id}>Руководитель {m.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5 min-w-[160px]">
                <label className="text-xs font-medium text-muted-foreground">Клиент</label>
                <Select value={filterClientId} onValueChange={setFilterClientId}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Все клиенты" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Все клиенты</SelectItem>
                    {clientsData?.items?.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.companyName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5 min-w-[160px]">
                <label className="text-xs font-medium text-muted-foreground">Тип периода</label>
                <Select value={periodMode} onValueChange={v => setPeriodMode(v as any)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Все периоды</SelectItem>
                    <SelectItem value="current">Текущий месяц</SelectItem>
                    <SelectItem value="month">По месяцу</SelectItem>
                    <SelectItem value="custom">Произвольный</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {periodMode === "month" && (
                <div className="flex flex-col gap-1.5 min-w-[180px]">
                  <label className="text-xs font-medium text-muted-foreground">Месяц</label>
                  <Select value={filterMonth} onValueChange={setFilterMonth}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Выберите месяц" /></SelectTrigger>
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
                  <div className="flex flex-col gap-1.5 min-w-[140px]">
                    <label className="text-xs font-medium text-muted-foreground">С даты</label>
                    <Input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div className="flex flex-col gap-1.5 min-w-[140px]">
                    <label className="text-xs font-medium text-muted-foreground">По дату</label>
                    <Input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="h-8 text-sm" />
                  </div>
                </>
              )}
              {hasFilters && (
                <Button variant="outline" size="sm" className="h-8 mt-auto"
                  onClick={() => { setFilterLawyerId("me"); setFilterClientId("all"); setPeriodMode("all"); setFilterMonth("all"); setCustomStart(""); setCustomEnd(""); }}>
                  Сбросить
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <CreditCard className="h-4 w-4" /> Всего заработано
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {isLoading ? <Skeleton className="h-7 w-24" /> :
                <p className="text-2xl font-bold">{formatMoney(totalAmount)}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Clock className="h-4 w-4" /> Всего часов
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {isLoading ? <Skeleton className="h-7 w-24" /> :
                <p className="text-2xl font-bold">{formatHours(totalHours)}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4" /> Всего с НДС
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {isLoading ? <Skeleton className="h-7 w-24" /> : (
                <p className="text-2xl font-bold">{formatMoney(totalWithVat)}</p>
              )}
            </CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map(i => <Skeleton key={i} className="h-32 w-full" />)}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            Записей биллинга пока нет
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {months.map(([month, items]) => {
              const mHours = items.reduce((s, e) => s + Number(e.hours), 0);
              const mAmount = items.reduce((s, e) => s + Number(e.amount), 0);
              return (
                <Card key={month}>
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base capitalize">{monthLabel(month)}</CardTitle>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <span>{formatHours(mHours)}</span>
                        <Badge variant="secondary" className="font-semibold">{formatMoney(mAmount)}</Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <div className="divide-y">
                      {items.map(e => (
                        <div key={e.id} className="py-2.5 flex items-center justify-between gap-4">
                          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{e.description}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(e.date)}</p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 text-sm">
                            <span className="text-muted-foreground">{formatHours(Number(e.hours))}</span>
                            <span className="font-semibold">{formatMoney(Number(e.amount))}</span>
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
      </div>
    </AppLayout>
  );
}
