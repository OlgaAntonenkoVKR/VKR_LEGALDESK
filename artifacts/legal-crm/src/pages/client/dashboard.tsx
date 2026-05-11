import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  useGetCurrentBilling,
  useGetActiveContract,
  useListConsultations,
  useListDocuments,
  useListBillingEntries,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/layout/AppLayout";
import { Link } from "wouter";
import {
  AlertTriangle,
  MessageSquare,
  FileText,
  Download,
  Plus,
  Clock,
  Banknote,
  User,
  ChevronRight,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Inbox,
  Calendar,
} from "lucide-react";
import { format, formatDistanceToNow, startOfQuarter, endOfQuarter } from "date-fns";
import { ru } from "date-fns/locale";

const STATUS_LABEL: Record<string, string> = {
  open: "Новая",
  in_progress: "В работе",
  resumed: "Возобновлена",
  closed: "Завершена",
};

const LEGAL_AREA_LABEL: Record<string, string> = {
  labor: "Трудовое право",
  civil: "Гражданское право",
  tax: "Налоговое право",
  corporate: "Корпоративное право",
  other: "Другое",
};

function formatRub(n: number | string | undefined) {
  if (n === undefined || n === null) return "0 ₽";
  return Number(n).toLocaleString("ru-RU") + " ₽";
}

function formatHours(n: number | string | undefined) {
  if (n === undefined || n === null) return "0";
  return Number(n).toLocaleString("ru-RU", { maximumFractionDigits: 1 });
}

type PeriodType = "month" | "quarter" | "custom";

function getCurrentQuarterRange() {
  const now = new Date();
  return {
    start: format(startOfQuarter(now), "yyyy-MM-dd"),
    end: format(endOfQuarter(now), "yyyy-MM-dd"),
    label: `Q${Math.ceil((now.getMonth() + 1) / 3)} ${now.getFullYear()}`,
  };
}

function getCurrentMonthRange() {
  const now = new Date();
  return {
    start: format(new Date(now.getFullYear(), now.getMonth(), 1), "yyyy-MM-dd"),
    end: format(new Date(now.getFullYear(), now.getMonth() + 1, 0), "yyyy-MM-dd"),
    label: format(now, "LLLL yyyy", { locale: ru }),
  };
}

export default function ClientDashboard() {
  const { user } = useAuth();

  const [periodType, setPeriodType] = useState<PeriodType>("month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const { data: billing, isLoading: billingLoading } = useGetCurrentBilling({});
  const { data: contract, isLoading: contractLoading } = useGetActiveContract("me");
  const { data: consultationsData, isLoading: consultLoading } = useListConsultations({});
  const { data: documentsData, isLoading: docsLoading } = useListDocuments({ type: "outgoing" as any });
  const { data: allEntries = [], isLoading: entriesLoading } = useListBillingEntries({});

  const allConsultations = consultationsData?.items ?? [];
  const activeConsultations = allConsultations
    .filter((c) => ["open", "in_progress", "resumed"].includes(c.status as string))
    .sort((a, b) => new Date(b.updatedAt ?? b.createdAt).getTime() - new Date(a.updatedAt ?? a.createdAt).getTime());

  const closedCount = allConsultations.filter((c) => c.status === "closed").length;

  const recentActivity = [...allConsultations]
    .sort((a, b) => new Date(b.updatedAt ?? b.createdAt).getTime() - new Date(a.updatedAt ?? a.createdAt).getTime())
    .slice(0, 5);

  const recentDocs = (documentsData ?? [])
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const assignedLawyerName =
    allConsultations.find((c) => c.assignedLawyerName)?.assignedLawyerName ?? null;

  const hoursSpent = Number(billing?.hoursSpent ?? 0);
  const subscriptionHours = contract?.subscriptionHours ?? 0;
  const hoursLeft = subscriptionHours > 0 ? subscriptionHours - hoursSpent : null;
  const progressPercent = subscriptionHours > 0 ? Math.min((hoursSpent / subscriptionHours) * 100, 100) : 0;
  const isLowHours = hoursLeft !== null && hoursLeft < 3;

  const companyName = (billing as any)?.clientName ?? null;

  const periodRange = useMemo(() => {
    if (periodType === "month") return getCurrentMonthRange();
    if (periodType === "quarter") return getCurrentQuarterRange();
    return {
      start: customStart,
      end: customEnd,
      label: customStart && customEnd
        ? `${format(new Date(customStart), "d MMM", { locale: ru })} — ${format(new Date(customEnd), "d MMM yyyy", { locale: ru })}`
        : "Период",
    };
  }, [periodType, customStart, customEnd]);

  const filteredEntries = useMemo(() => {
    if (!periodRange.start || !periodRange.end) return [];
    return allEntries.filter((e) => {
      const d = e.date;
      return d >= periodRange.start && d <= periodRange.end;
    });
  }, [allEntries, periodRange]);

  const periodHours = filteredEntries.reduce((s, e) => s + Number(e.hours), 0);
  const periodAmount = filteredEntries.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <AppLayout>
      <div className="flex flex-col gap-2 mb-6">
        <h1 className="text-2xl font-bold tracking-tight">
          Добро пожаловать, {user?.fullName}
        </h1>
        <p className="text-muted-foreground text-sm">
          {companyName
            ? <><span className="font-medium text-foreground">{companyName}</span> · </>
            : null}
          {format(new Date(), "d MMMM yyyy", { locale: ru })} · Обзор вашего юридического кабинета
        </p>
      </div>

      <div className="grid lg:grid-cols-[1fr_280px] gap-6 items-start">
        {/* ── LEFT COLUMN ─────────────────────────────────── */}
        <div className="flex flex-col gap-6">

          {/* BLOCK 1 — Стоимость услуг */}
          <Card className={isLowHours ? "border-red-300 bg-red-50/50 dark:bg-red-950/20 dark:border-red-900" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-muted-foreground" />
                  Стоимость услуг
                </CardTitle>
                <div className="flex items-center gap-1">
                  {(["month", "quarter", "custom"] as PeriodType[]).map((pt) => (
                    <Button
                      key={pt}
                      variant={periodType === pt ? "default" : "ghost"}
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setPeriodType(pt)}
                    >
                      {pt === "month" ? "Месяц" : pt === "quarter" ? "Квартал" : "Период"}
                    </Button>
                  ))}
                </div>
              </div>
              {periodType === "custom" && (
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <input
                    type="date"
                    className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                  />
                  <span className="text-muted-foreground text-sm">—</span>
                  <input
                    type="date"
                    className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                  />
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {(billingLoading || contractLoading || (periodType !== "month" && entriesLoading)) ? (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-6 w-1/3" />
                </div>
              ) : periodType === "month" ? (
                <>
                  <p className="text-xs text-muted-foreground capitalize">{periodRange.label}</p>
                  {subscriptionHours > 0 ? (
                    <>
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          <p className="text-3xl font-bold tabular-nums">
                            {formatHours(hoursSpent)}
                            <span className="text-lg font-normal text-muted-foreground">
                              {" "}/ {formatHours(subscriptionHours)} ч
                            </span>
                          </p>
                          <p className="text-sm text-muted-foreground mt-0.5">использовано в этом месяце</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xl font-bold">{formatRub(billing?.amount)}</p>
                          <p className="text-xs text-muted-foreground">начислено</p>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Progress
                          value={progressPercent}
                          className={`h-3 ${isLowHours ? "[&>div]:bg-red-500" : "[&>div]:bg-primary"}`}
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>0 ч</span>
                          {hoursLeft !== null && (
                            <span className={isLowHours ? "text-red-600 font-medium" : ""}>
                              Осталось: {formatHours(hoursLeft)} ч
                            </span>
                          )}
                          <span>{formatHours(subscriptionHours)} ч</span>
                        </div>
                      </div>
                      {isLowHours && (
                        <div className="flex items-start gap-2 rounded-md bg-red-100 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-sm text-red-700 dark:text-red-400">
                          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                          <span>Осталось менее 3 часов по абонементу. Свяжитесь с юристом для пополнения.</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-3xl font-bold tabular-nums">{formatRub(billing?.amount)}</p>
                        <p className="text-sm text-muted-foreground mt-0.5">начислено за месяц</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xl font-bold">{formatHours(hoursSpent)} ч</p>
                        <p className="text-xs text-muted-foreground">отработано</p>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground capitalize">{periodRange.label}</p>
                  {periodType === "custom" && (!customStart || !customEnd) ? (
                    <p className="text-sm text-muted-foreground py-2">Выберите период</p>
                  ) : (
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-3xl font-bold tabular-nums">{formatRub(periodAmount)}</p>
                        <p className="text-sm text-muted-foreground mt-0.5">начислено за период</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xl font-bold">{formatHours(periodHours)} ч</p>
                        <p className="text-xs text-muted-foreground">отработано</p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* BLOCK 2 — Новый запрос (moved up) */}
          <Link href="/client/consultations/new">
            <div className="flex items-center justify-between rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 hover:border-primary/60 transition-all cursor-pointer p-5 group">
              <div>
                <p className="text-base font-semibold text-primary">Новый запрос</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Отправьте вопрос юристу — ответим в кратчайшие сроки
                </p>
              </div>
              <div className="bg-primary rounded-full p-3 group-hover:scale-110 transition-transform">
                <Plus className="h-5 w-5 text-white" />
              </div>
            </div>
          </Link>

          {/* BLOCK 3 — Активные запросы */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  Мои активные запросы
                </CardTitle>
                <Link href="/client/consultations">
                  <Button variant="ghost" size="sm" className="text-xs h-7 gap-1">
                    Все <ChevronRight className="h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {consultLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : activeConsultations.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center text-muted-foreground gap-2">
                  <CheckCircle2 className="h-8 w-8 text-green-500/70" />
                  <p className="text-sm">Нет активных запросов</p>
                  <p className="text-xs">Все вопросы решены или ответы получены</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeConsultations.map((c) => {
                    const statusStr = c.status as string;
                    const needsAction = statusStr === "resumed";
                    return (
                      <Link key={c.id} href={`/client/consultations/${c.id}`}>
                        <div
                          className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors hover:bg-muted/50 ${
                            needsAction
                              ? "border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-900"
                              : ""
                          }`}
                        >
                          <div className="mt-0.5">
                            {statusStr === "open" && <Inbox className="h-4 w-4 text-blue-500" />}
                            {statusStr === "in_progress" && <Loader2 className="h-4 w-4 text-primary" />}
                            {statusStr === "resumed" && <RotateCcw className="h-4 w-4 text-amber-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium leading-tight truncate">{c.title}</p>
                              <Badge
                                variant="outline"
                                className={`shrink-0 text-xs ${
                                  statusStr === "open"
                                    ? "border-blue-300 text-blue-700 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 dark:text-blue-400"
                                    : statusStr === "in_progress"
                                    ? "border-orange-300 text-orange-700 bg-orange-50 dark:bg-orange-950/30 dark:border-orange-800 dark:text-orange-400"
                                    : statusStr === "resumed"
                                    ? "border-amber-400 text-amber-700 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 dark:text-amber-400"
                                    : ""
                                }`}
                              >
                                {STATUS_LABEL[c.status] ?? c.status}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                              <span>{LEGAL_AREA_LABEL[c.legalArea] ?? c.legalArea}</span>
                              {c.assignedLawyerName && (
                                <>
                                  <span>·</span>
                                  <span>{c.assignedLawyerName}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* BLOCK 4 — Последние события */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                Последние события
              </CardTitle>
            </CardHeader>
            <CardContent>
              {consultLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : recentActivity.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Нет событий</p>
              ) : (
                <div className="space-y-0 divide-y">
                  {recentActivity.map((c) => {
                    const date = c.updatedAt ?? c.createdAt;
                    const cStatus = c.status as string;
                    let eventText = "";
                    if (cStatus === "closed") eventText = "Юрист ответил на запрос";
                    else if (cStatus === "in_progress") eventText = "Запрос взят в работу";
                    else if (cStatus === "resumed") eventText = "Запрос возобновлён";
                    else eventText = "Новый запрос создан";

                    return (
                      <Link key={c.id} href={`/client/consultations/${c.id}`}>
                        <div className="flex items-start gap-3 py-3 cursor-pointer hover:bg-muted/30 -mx-1 px-1 rounded transition-colors">
                          <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm leading-snug">
                              <span className="text-muted-foreground">{eventText}: </span>
                              <span className="font-medium">{c.title}</span>
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {formatDistanceToNow(new Date(date), { addSuffix: true, locale: ru })}
                              {c.assignedLawyerName && ` · ${c.assignedLawyerName}`}
                            </p>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* BLOCK 5 — Документы */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  Документы от юристов
                </CardTitle>
                <Link href="/client/documents">
                  <Button variant="ghost" size="sm" className="text-xs h-7 gap-1">
                    Все <ChevronRight className="h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {docsLoading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
                </div>
              ) : recentDocs.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Нет документов</p>
              ) : (
                <div className="space-y-2">
                  {recentDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center gap-3 rounded-lg border p-3 bg-muted/20"
                    >
                      <FileText className="h-8 w-8 text-muted-foreground/50 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{doc.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(doc.createdAt), "d MMM yyyy", { locale: ru })}
                          {doc.uploadedByName && ` · ${doc.uploadedByName}`}
                        </p>
                      </div>
                      {doc.fileUrl ? (
                        <a href={doc.fileUrl} target="_blank" rel="noreferrer">
                          <Button size="sm" variant="outline" className="shrink-0 gap-1.5">
                            <Download className="h-3.5 w-3.5" />
                            Скачать
                          </Button>
                        </a>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ── RIGHT SIDEBAR ─────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          {/* Contract card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Договор
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {contractLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : contract ? (
                <>
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">Номер договора</p>
                    <p className="text-sm font-semibold leading-tight">
                      {(contract as any).contractNumber || contract.title}
                    </p>
                  </div>

                  {(() => {
                    const legalAreas: string[] = (contract as any).legalAreas ?? [];
                    return legalAreas.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {legalAreas.map((a: string) => (
                          <Badge key={a} variant="secondary" className="text-xs font-normal">{a}</Badge>
                        ))}
                      </div>
                    ) : null;
                  })()}

                  <div className="border-t pt-2 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Ставка</span>
                      <span className="font-medium">{formatRub(contract.hourlyRate)} / час</span>
                    </div>
                    {contract.subscriptionHours && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Абонемент</span>
                        <span className="font-medium">{contract.subscriptionHours} ч/мес</span>
                      </div>
                    )}
                    {(contract as any).subscriptionAmount && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Сумма/мес</span>
                        <span className="font-medium">{formatRub((contract as any).subscriptionAmount)}</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t pt-2 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Начало</span>
                      <span className="font-medium">
                        {contract.startDate
                          ? format(new Date(contract.startDate), "d MMM yyyy", { locale: ru })
                          : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Окончание</span>
                      <span className="font-medium">
                        {contract.endDate
                          ? format(new Date(contract.endDate), "d MMM yyyy", { locale: ru })
                          : "Бессрочно"}
                      </span>
                    </div>
                  </div>

                  {contract.isActive && (
                    <Badge variant="outline" className="text-xs text-green-700 border-green-300 bg-green-50 dark:bg-green-950/30 dark:border-green-900 dark:text-green-400 w-fit">
                      Активен
                    </Badge>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Нет активного договора</p>
              )}
            </CardContent>
          </Card>

          {/* Lawyer card */}
          {(consultLoading || assignedLawyerName) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Ваш юрист
                </CardTitle>
              </CardHeader>
              <CardContent>
                {consultLoading ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <User className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium leading-tight">
                        {assignedLawyerName ?? "Назначается"}
                      </p>
                      <p className="text-xs text-muted-foreground">Ответственный юрист</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Quick stats — clickable */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Статистика
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {consultLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ) : (
                <>
                  <Link href="/client/consultations?status=active">
                    <div className="flex justify-between items-center text-sm rounded-md px-2 py-2 cursor-pointer hover:bg-muted/60 transition-colors group">
                      <span className="text-muted-foreground group-hover:text-foreground transition-colors">Активных</span>
                      <div className="flex items-center gap-1">
                        <span className="font-semibold">{activeConsultations.length}</span>
                        <ChevronRight className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </Link>
                  <Link href="/client/consultations">
                    <div className="flex justify-between items-center text-sm rounded-md px-2 py-2 cursor-pointer hover:bg-muted/60 transition-colors group">
                      <span className="text-muted-foreground group-hover:text-foreground transition-colors">Всего запросов</span>
                      <div className="flex items-center gap-1">
                        <span className="font-semibold">{allConsultations.length}</span>
                        <ChevronRight className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </Link>
                  <Link href="/client/consultations?status=closed">
                    <div className="flex justify-between items-center text-sm rounded-md px-2 py-2 cursor-pointer hover:bg-muted/60 transition-colors group">
                      <span className="text-muted-foreground group-hover:text-foreground transition-colors">Завершено</span>
                      <div className="flex items-center gap-1">
                        <span className="font-semibold">{closedCount}</span>
                        <ChevronRight className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </Link>
                </>
              )}
            </CardContent>
          </Card>

          {/* Calendar hint */}
          <Link href="/client/calendar">
            <Card className="cursor-pointer hover:border-primary/40 transition-colors group">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition-colors">
                  <Calendar className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">Календарь</p>
                  <p className="text-xs text-muted-foreground">События и встречи</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" />
              </CardContent>
            </Card>
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}
