import { useState, useMemo, useEffect } from "react";
import { useListConsultations } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, MessageSquare, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { Link, useSearch } from "wouter";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const LEGAL_AREA_LABELS: Record<string, string> = {
  labor: "Трудовое право",
  civil: "Гражданское право",
  tax: "Налоговое право",
  corporate: "Корпоративное право",
  other: "Другое",
};

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  open:        { label: "Новая",        cls: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900" },
  in_progress: { label: "В работе",     cls: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900" },
  resumed:     { label: "Возобновлена", cls: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900" },
  closed:      { label: "Завершена",    cls: "bg-green-50 text-green-800 border-green-200 dark:bg-green-950/30 dark:text-green-300 dark:border-green-900" },
  archived:    { label: "Архив",        cls: "text-muted-foreground" },
  cancelled:   { label: "Отменена",     cls: "bg-gray-100 text-gray-600 border-gray-300 dark:bg-gray-900/40 dark:text-gray-400 dark:border-gray-700" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, cls: "" };
  return (
    <Badge variant="outline" className={`text-xs font-medium shrink-0 ${cfg.cls}`}>
      {cfg.label}
    </Badge>
  );
}

export default function ClientConsultations() {
  const search = useSearch();
  const urlParams = new URLSearchParams(search);
  const urlStatus = urlParams.get("status") ?? "";

  const [legalArea, setLegalArea] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>(urlStatus);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo]   = useState("");
  const [filtersOpen, setFiltersOpen] = useState(!!urlStatus);

  useEffect(() => {
    if (urlStatus) {
      setStatusFilter(urlStatus);
      setFiltersOpen(true);
    }
  }, [urlStatus]);

  const params = useMemo(() => ({
    ...(legalArea && legalArea !== "all" ? { legalArea: legalArea as any } : {}),
    ...(dateFrom ? { dateFrom } : {}),
    ...(dateTo   ? { dateTo }   : {}),
  }), [legalArea, dateFrom, dateTo]);

  const { data, isLoading } = useListConsultations(params);
  const allItems = data?.items ?? [];

  const items = useMemo(() => {
    if (!statusFilter || statusFilter === "all") return allItems;
    if (statusFilter === "active") return allItems.filter((c) => ["open", "in_progress", "resumed"].includes(c.status as string));
    if (statusFilter === "closed") return allItems.filter((c) => c.status === "closed");
    return allItems.filter((c) => c.status === statusFilter);
  }, [allItems, statusFilter]);

  const hasFilters = legalArea !== "all" || dateFrom || dateTo || (!!statusFilter && statusFilter !== "all");

  function clearFilters() {
    setLegalArea("all");
    setDateFrom("");
    setDateTo("");
    setStatusFilter("");
  }

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight">Консультации</h1>
          <div className="flex items-center gap-2">
            <Button
              variant={filtersOpen ? "secondary" : "outline"}
              size="sm"
              onClick={() => setFiltersOpen((v) => !v)}
              className="gap-1.5"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Фильтры
              {hasFilters && (
                <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold">
                  !
                </span>
              )}
            </Button>
            <Link href="/client/consultations/new">
              <Button className="gap-1.5">
                <Plus className="h-4 w-4" />
                Новый запрос
              </Button>
            </Link>
          </div>
        </div>

        {/* Filter panel */}
        {filtersOpen && (
          <div className="rounded-xl border bg-muted/30 p-4 flex flex-wrap gap-4 items-end">
            {/* Status filter */}
            <div className="flex flex-col gap-1.5 min-w-[180px]">
              <Label className="text-xs text-muted-foreground">Статус</Label>
              <Select value={statusFilter || "all"} onValueChange={(v) => setStatusFilter(v === "all" ? "" : v)}>
                <SelectTrigger className="h-9 bg-background">
                  <SelectValue placeholder="Все статусы" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Все статусы</SelectItem>
                  <SelectItem value="open">Новая</SelectItem>
                  <SelectItem value="in_progress">В работе</SelectItem>
                  <SelectItem value="resumed">Возобновлена</SelectItem>
                  <SelectItem value="closed">Завершена</SelectItem>
                  <SelectItem value="cancelled">Отменена</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Legal area filter */}
            <div className="flex flex-col gap-1.5 min-w-[200px]">
              <Label className="text-xs text-muted-foreground">Сфера законодательства</Label>
              <Select value={legalArea} onValueChange={setLegalArea}>
                <SelectTrigger className="h-9 bg-background">
                  <SelectValue placeholder="Все сферы" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Все сферы</SelectItem>
                  {Object.entries(LEGAL_AREA_LABELS).map(([val, label]) => (
                    <SelectItem key={val} value={val}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date range */}
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Дата с</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 bg-background w-40"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Дата по</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 bg-background w-40"
              />
            </div>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1.5 text-muted-foreground h-9">
                <X className="h-3.5 w-3.5" />
                Сбросить
              </Button>
            )}
          </div>
        )}

        {/* Summary row */}
        {!isLoading && (
          <p className="text-sm text-muted-foreground -mt-2">
            {items.length === 0
              ? "Нет консультаций"
              : `${items.length} ${items.length === 1 ? "консультация" : items.length < 5 ? "консультации" : "консультаций"}`}
            {hasFilters && " (с фильтрами)"}
          </p>
        )}

        {/* List */}
        <div className="flex flex-col gap-3">
          {isLoading ? (
            Array(4).fill(0).map((_, i) => (
              <div key={i} className="rounded-xl border p-4 flex gap-4 items-center">
                <Skeleton className="h-5 w-5 rounded" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            ))
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center text-muted-foreground gap-3">
              <MessageSquare className="h-10 w-10 opacity-30" />
              <p className="font-medium">
                {hasFilters ? "Ничего не найдено по выбранным фильтрам" : "Нет консультаций"}
              </p>
              {!hasFilters && (
                <p className="text-sm">Создайте первый запрос юристу</p>
              )}
              {hasFilters && (
                <Button variant="outline" size="sm" onClick={clearFilters}>Сбросить фильтры</Button>
              )}
            </div>
          ) : (
            items.map((cons) => {
              const st = cons.status as string;
              const isCancelled = st === "cancelled";
              return (
                <Link key={cons.id} href={`/client/consultations/${cons.id}`}>
                  <div
                    className={`flex items-center gap-4 rounded-xl border bg-card p-4 cursor-pointer hover:bg-muted/40 transition-colors group ${isCancelled ? "opacity-70" : ""}`}
                  >
                    <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${isCancelled ? "bg-gray-100" : "bg-primary/10"}`}>
                      <MessageSquare className={`h-4 w-4 ${isCancelled ? "text-gray-400" : "text-primary"}`} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate leading-tight">{cons.title}</p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground flex-wrap">
                        <span>{LEGAL_AREA_LABELS[cons.legalArea] ?? cons.legalArea}</span>
                        {cons.assignedLawyerName && (
                          <>
                            <span>·</span>
                            <span>{cons.assignedLawyerName}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>{format(new Date(cons.createdAt), "d MMM yyyy", { locale: ru })}</span>
                        {(cons as any).messagesCount != null && (
                          <>
                            <span>·</span>
                            <span>{(cons as any).messagesCount} сообщ.</span>
                          </>
                        )}
                      </div>
                    </div>

                    <StatusBadge status={st} />
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </AppLayout>
  );
}
