import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link, useSearch } from "wouter";
import { Clock, User, AlertCircle, UserCheck } from "lucide-react";
import { useListEmployees } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type ConsultationStatus = "open" | "in_progress" | "closed" | "resumed" | "archived" | "cancelled";

interface Consultation {
  id: string;
  title: string;
  clientName: string;
  clientId: string;
  status: ConsultationStatus;
  assignedLawyerName: string | null;
  assignedLawyerId: string | null;
  createdAt: string;
  dueDate: string | null;
}
interface Client { id: string; companyName: string; }

const statusConfig: Record<string, { label: string; colLabel: string; color: string; badgeClass: string }> = {
  new: { label: "Новая", colLabel: "Новые", color: "bg-blue-50 border-blue-200", badgeClass: "bg-blue-100 text-blue-800 border-blue-200" },
  in_progress: { label: "В работе", colLabel: "В работе", color: "bg-amber-50 border-amber-200", badgeClass: "bg-amber-100 text-amber-800 border-amber-200" },
  closed: { label: "Завершено", colLabel: "Завершённые", color: "bg-green-50 border-green-200", badgeClass: "bg-green-100 text-green-800 border-green-200" },
};

function getColKey(status: ConsultationStatus): "new" | "in_progress" | "closed" {
  if (status === "open" || status === "resumed") return "new";
  if (status === "in_progress") return "in_progress";
  return "closed";
}
function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

type FilterStatus = "all" | "open" | "in_progress" | "closed";
type PeriodType = "all" | "current_month" | "custom";

function getMonthStart() {
  const d = new Date(); d.setDate(1); d.setHours(0,0,0,0);
  return d.toISOString().substring(0,10);
}
function getTodayStr() { return new Date().toISOString().substring(0,10); }

export default function ManagerConsultations() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const initialFilter = (params.get("filter") as FilterStatus) || "all";
  const [filter, setFilter] = useState<FilterStatus>(initialFilter);
  const [clientId, setClientId] = useState("all");
  const [period, setPeriod] = useState<PeriodType>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [assignDialog, setAssignDialog] = useState<Consultation | null>(null);
  const [assignLawyerId, setAssignLawyerId] = useState("");
  const [assignDueDate, setAssignDueDate] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const now = new Date();

  useEffect(() => { setFilter(initialFilter); }, [initialFilter]);

  const { data: clientsData } = useQuery<{ items: Client[] }>({
    queryKey: ["manager-clients-for-filter"],
    queryFn: () => fetch("/api/clients?limit=100", { credentials: "include" }).then(r => r.json()),
  });
  const clients = clientsData?.items ?? [];

  const resolvedDateFrom = period === "current_month" ? getMonthStart() : (period === "custom" ? dateFrom : "");
  const resolvedDateTo = period === "current_month" ? getTodayStr() : (period === "custom" ? dateTo : "");

  const { data, isLoading } = useQuery<{ items: Consultation[] }>({
    queryKey: ["manager-consultations-kanban", filter, clientId, period, dateFrom, dateTo],
    queryFn: () => {
      const p = new URLSearchParams({ limit: "200" });
      if (filter !== "all") p.set("status", filter);
      if (clientId !== "all") p.set("clientId", clientId);
      if (resolvedDateFrom) p.set("dateFrom", resolvedDateFrom);
      if (resolvedDateTo) p.set("dateTo", resolvedDateTo);
      return fetch(`/api/consultations?${p}`, { credentials: "include" }).then(r => r.json());
    },
    refetchInterval: 30000,
  });

  const { data: employees } = useListEmployees();

  const assignMutation = useMutation({
    mutationFn: ({ id, lawyerId, dueDate }: { id: string; lawyerId: string; dueDate?: string }) =>
      fetch(`/api/consultations/${id}/assign`, {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ lawyerId, dueDate: dueDate || undefined }),
      }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manager-consultations-kanban"] });
      toast({ title: "Консультация назначена юристу" });
      setAssignDialog(null); setAssignLawyerId(""); setAssignDueDate("");
    },
    onError: () => toast({ title: "Ошибка при назначении", variant: "destructive" }),
  });

  const all = data?.items ?? [];
  const columns: { key: "new" | "in_progress" | "closed"; items: Consultation[] }[] = [
    { key: "new", items: all.filter(c => getColKey(c.status) === "new") },
    { key: "in_progress", items: all.filter(c => getColKey(c.status) === "in_progress") },
    { key: "closed", items: all.filter(c => getColKey(c.status) === "closed") },
  ];

  const filterButtons: { value: FilterStatus; label: string }[] = [
    { value: "all", label: "Все" },
    { value: "open", label: "Новые" },
    { value: "in_progress", label: "В работе" },
    { value: "closed", label: "Завершённые" },
  ];

  const handleAssignOpen = (e: React.MouseEvent, cons: Consultation) => {
    e.preventDefault(); e.stopPropagation();
    setAssignDialog(cons); setAssignLawyerId(cons.assignedLawyerId ?? ""); setAssignDueDate("");
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Консультации</h1>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex gap-1.5 flex-wrap">
            {filterButtons.map(fb => (
              <Button key={fb.value} variant={filter === fb.value ? "default" : "outline"} size="sm" onClick={() => setFilter(fb.value)}>
                {fb.label}
              </Button>
            ))}
          </div>

          {clients.length > 0 && (
            <Select value={clientId} onValueChange={setClientId}>
              <SelectTrigger className="h-9 text-sm w-[180px]">
                <SelectValue placeholder="Все клиенты" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все клиенты</SelectItem>
                {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.companyName}</SelectItem>)}
              </SelectContent>
            </Select>
          )}

          <div className="flex gap-1.5">
            {([["all","Все период"], ["current_month","Текущий месяц"], ["custom","Задать период"]] as [PeriodType, string][]).map(([val, lbl]) => (
              <Button key={val} variant={period === val ? "default" : "outline"} size="sm" onClick={() => setPeriod(val)}>
                {lbl}
              </Button>
            ))}
          </div>

          {period === "custom" && (
            <div className="flex items-center gap-2">
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 w-[140px] text-sm" />
              <span className="text-muted-foreground text-sm">—</span>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 w-[140px] text-sm" />
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-3 gap-4">
            {[0,1,2].map(i => (
              <div key={i} className="flex flex-col gap-3">
                <Skeleton className="h-8 w-32" />
                {Array(3).fill(0).map((_, j) => <Skeleton key={j} className="h-28 w-full rounded-xl" />)}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-4 items-start">
            {columns.map(col => {
              const cfg = statusConfig[col.key];
              return (
                <div key={col.key} className="flex flex-col gap-3">
                  <div className={`flex items-center justify-between px-3 py-2 rounded-lg border ${cfg.color}`}>
                    <span className="font-semibold text-sm">{cfg.colLabel}</span>
                    <Badge variant="outline" className={`text-xs ${cfg.badgeClass}`}>{col.items.length}</Badge>
                  </div>
                  {col.items.length === 0 ? (
                    <div className="text-center text-sm text-muted-foreground py-8 border-2 border-dashed rounded-xl">Нет консультаций</div>
                  ) : (
                    col.items.map(cons => {
                      const isOverdue = col.key === "in_progress" && cons.dueDate && new Date(cons.dueDate) < now;
                      const needsAssignment = col.key === "new" && !cons.assignedLawyerId;
                      const isResumed = cons.status === "resumed";
                      return (
                        <Link key={cons.id} href={`/manager/consultations/${cons.id}`}>
                          <Card className={`hover:shadow-md transition-shadow cursor-pointer border hover:border-primary/30 relative ${isResumed ? "border-orange-400 bg-orange-50/50 dark:bg-orange-950/20" : ""}`}>
                            {isResumed && <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-orange-500 ring-2 ring-white" title="Возобновлено клиентом" />}
                            {isOverdue && !isResumed && <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" title="Просрочено" />}
                            {needsAssignment && !isResumed && !isOverdue && <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-orange-400 ring-2 ring-white" title="Не назначен юрист" />}
                            <CardHeader className="pb-2 pt-3 px-4">
                              <div className="flex items-start gap-2 pr-4">
                                <CardTitle className="text-sm font-medium leading-snug line-clamp-2">{cons.title}</CardTitle>
                                <span className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded border ${isResumed ? "bg-orange-100 text-orange-700 border-orange-300" : cons.status === "cancelled" ? "bg-gray-100 text-gray-600 border-gray-300" : cfg.badgeClass}`}>
                                  {isResumed ? "Возобновлено" : cons.status === "cancelled" ? "Отменена" : cfg.label}
                                </span>
                              </div>
                            </CardHeader>
                            <CardContent className="px-4 pb-3 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <span className="font-medium text-foreground truncate">{cons.clientName || "—"}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Clock className="h-3 w-3 shrink-0" />
                                <span>{formatTime(cons.createdAt)}</span>
                              </div>
                              {cons.dueDate && col.key === "in_progress" && (
                                <div className={`flex items-center gap-1.5 text-xs ${isOverdue ? "text-red-600 font-medium" : "text-muted-foreground"}`}>
                                  {isOverdue && <AlertCircle className="h-3 w-3 shrink-0" />}
                                  <span>Срок: {formatDate(cons.dueDate)}</span>
                                </div>
                              )}
                              <div className="flex items-center justify-between pt-0.5">
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <User className="h-3 w-3 shrink-0" />
                                  <span>{cons.assignedLawyerName || <span className="italic">Не назначен</span>}</span>
                                </div>
                                {col.key !== "closed" && (
                                  <Button variant="ghost" size="sm" className="h-6 px-2 text-xs gap-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                    onClick={e => handleAssignOpen(e, cons)}>
                                    <UserCheck className="h-3 w-3" /> Назначить
                                  </Button>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        </Link>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={!!assignDialog} onOpenChange={() => setAssignDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Назначить юриста</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground line-clamp-2">{assignDialog?.title}</p>
          <div className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Юрист</label>
              <Select value={assignLawyerId} onValueChange={setAssignLawyerId}>
                <SelectTrigger><SelectValue placeholder="Выберите юриста" /></SelectTrigger>
                <SelectContent>
                  {employees?.filter(e => e.userId).map(e => (
                    <SelectItem key={e.userId!} value={e.userId!}>{e.fullName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Срок ответа (опционально)</label>
              <Input type="date" value={assignDueDate} onChange={e => setAssignDueDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setAssignDialog(null)}>Отмена</Button>
            <Button disabled={!assignLawyerId || assignMutation.isPending}
              onClick={() => assignMutation.mutate({ id: assignDialog!.id, lawyerId: assignLawyerId, dueDate: assignDueDate })}>
              {assignMutation.isPending ? "Назначение..." : "Назначить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
