import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { CreditCard, Clock, TrendingUp } from "lucide-react";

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

export default function LawyerBilling() {
  const { user } = useAuth();

  const { data: rawEntries, isLoading } = useQuery<BillingEntry[]>({
    queryKey: ["lawyer-billing-entries", user?.id],
    queryFn: () =>
      fetch(`/api/billing/entries?lawyerId=${user!.id}`, { credentials: "include" }).then(r => r.json()),
    enabled: !!user?.id,
  });
  const entries = Array.isArray(rawEntries) ? rawEntries : [];

  const totalHours = entries.reduce((s, e) => s + Number(e.hours), 0);
  const totalAmount = entries.reduce((s, e) => s + Number(e.amount), 0);

  const currentMonth = new Date().toISOString().substring(0, 7);
  const currentEntries = entries.filter(e => e.month === currentMonth);
  const currentHours = currentEntries.reduce((s, e) => s + Number(e.hours), 0);
  const currentAmount = currentEntries.reduce((s, e) => s + Number(e.amount), 0);

  const byMonth = new Map<string, BillingEntry[]>();
  for (const e of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!byMonth.has(e.month)) byMonth.set(e.month, []);
    byMonth.get(e.month)!.push(e);
  }
  const months = [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Мой биллинг</h1>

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
                <TrendingUp className="h-4 w-4" /> Текущий месяц
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {isLoading ? <Skeleton className="h-7 w-24" /> : (
                <div>
                  <p className="text-2xl font-bold">{formatMoney(currentAmount)}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{formatHours(currentHours)}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map(i => <Skeleton key={i} className="h-32 w-full" />)}
          </div>
        ) : entries.length === 0 ? (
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
