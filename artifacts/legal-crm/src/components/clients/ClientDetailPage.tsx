import { useState, useCallback, useRef } from "react";
import { useParams, Link, useLocation } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetClient, getGetClientQueryKey, useListEmployees, useUpdateClient } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Edit2, Pencil, Download, FileText, ListTodo, CheckSquare, Banknote, Users, MessageSquare, Clock, ExternalLink } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

const detailsFormSchema = z.object({
  contactPerson: z.string().optional(),
  position: z.string().optional(),
  email: z.string().email("Некорректный email").optional().or(z.literal("")),
  phone: z.string().optional(),
  assignedLawyerId: z.string().optional().nullable(),
});

const companyFormSchema = z.object({
  companyName: z.string().min(2, "Название компании обязательно"),
});

const contractFormSchema = z.object({
  contractNumber: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  hourlyRate: z.string().optional(),
  subscriptionHours: z.string().optional(),
  subscriptionAmount: z.string().optional(),
  legalAreas: z.string().optional(),
  isActive: z.boolean().optional(),
});

type Period = "month" | "quarter" | "half" | "year" | "custom";

const periodLabels: Record<Period, string> = {
  month: "Месяц",
  quarter: "Квартал",
  half: "Полгода",
  year: "Год",
  custom: "Период",
};

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

function formatAmount(amount: number) {
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(amount);
}

interface ClientDetailPageProps {
  readOnly?: boolean;
  backHref: string;
  clientLinkBase?: string;
  consultationLinkBase?: string;
}

function formatFileSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

interface DocItem {
  id: string;
  title: string;
  fileName: string;
  fileUrl: string | null;
  fileSize: number | null;
  uploadedByName: string | null;
  createdAt: string;
  consultationId: string | null;
  type: string;
}

function DocumentsTab({ clientId, consultationLinkBase }: { clientId: string; consultationLinkBase?: string }) {
  const { data: clientDocs = [], isLoading: clientLoading } = useQuery<DocItem[]>({
    queryKey: ["client-docs-incoming", clientId],
    queryFn: () => fetch(`/api/documents?clientId=${clientId}&type=incoming`, { credentials: "include" }).then(r => r.json()).then(d => Array.isArray(d) ? d : []),
    enabled: !!clientId,
  });
  const { data: lawyerDocs = [], isLoading: lawyerLoading } = useQuery<DocItem[]>({
    queryKey: ["client-docs-outgoing", clientId],
    queryFn: () => fetch(`/api/documents?clientId=${clientId}&type=outgoing`, { credentials: "include" }).then(r => r.json()).then(d => Array.isArray(d) ? d : []),
    enabled: !!clientId,
  });

  const renderList = (docs: DocItem[], loading: boolean, emptyText: string) => {
    if (loading) return <Skeleton className="h-20 w-full" />;
    if (!docs.length) return <p className="text-sm text-muted-foreground text-center py-6">{emptyText}</p>;
    return (
      <div className="flex flex-col gap-2">
        {docs.map(doc => (
          <div key={doc.id} className="flex items-center gap-3 p-3 border rounded-lg bg-background hover:bg-muted/40 transition-colors">
            <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{doc.title || doc.fileName}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 flex-wrap">
                {doc.uploadedByName && <><span>{doc.uploadedByName}</span><span>·</span></>}
                <span>{new Date(doc.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" })}</span>
                {doc.fileSize && <span>· {formatFileSize(doc.fileSize)}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              {consultationLinkBase && doc.consultationId && (
                <Link href={`${consultationLinkBase}/${doc.consultationId}`}>
                  <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
                    <ExternalLink className="h-3.5 w-3.5" />
                    К консультации
                  </Button>
                </Link>
              )}
              {doc.fileUrl && (
                <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="gap-1.5 h-8">
                    <Download className="h-3.5 w-3.5" />
                    Скачать
                  </Button>
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <Tabs defaultValue="from-client">
      <TabsList className="mb-4">
        <TabsTrigger value="from-client">
          Документы от клиента {clientDocs.length > 0 && <Badge variant="secondary" className="ml-1.5">{clientDocs.length}</Badge>}
        </TabsTrigger>
        <TabsTrigger value="from-lawyer">
          Документы от юристов {lawyerDocs.length > 0 && <Badge variant="secondary" className="ml-1.5">{lawyerDocs.length}</Badge>}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="from-client">
        {renderList(clientDocs, clientLoading, "Клиент не прикреплял файлов")}
      </TabsContent>
      <TabsContent value="from-lawyer">
        {renderList(lawyerDocs, lawyerLoading, "Юристы не прикрепляли файлов")}
      </TabsContent>
    </Tabs>
  );
}

const consultationStatusLabel: Record<string, { text: string; cls: string }> = {
  open: { text: "Новая", cls: "bg-blue-100 text-blue-800" },
  resumed: { text: "Возобновлена", cls: "bg-orange-100 text-orange-800" },
  in_progress: { text: "В работе", cls: "bg-amber-100 text-amber-800" },
  closed: { text: "Завершена", cls: "bg-green-100 text-green-800" },
  archived: { text: "Архив", cls: "bg-gray-100 text-gray-800" },
};

export function ClientDetailPage({ readOnly = false, backHref, consultationLinkBase }: ClientDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { data: client, isLoading: clientLoading } = useGetClient(id || "", {
    query: { enabled: !!id, queryKey: getGetClientQueryKey(id || "") },
  });
  const { data: employees } = useListEmployees();
  const updateClient = useUpdateClient();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [editCompanyOpen, setEditCompanyOpen] = useState(false);
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [editContractOpen, setEditContractOpen] = useState(false);
  const [repsOpen, setRepsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [period, setPeriod] = useState<Period>("month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [contractFileUrl, setContractFileUrl] = useState<string | null>(null);
  const [contractUploading, setContractUploading] = useState(false);
  const contractFileRef = useRef<HTMLInputElement>(null);

  const { data: representatives } = useQuery<any[]>({
    queryKey: ["client-representatives", id],
    queryFn: () => fetch(`/api/clients/${id}/representatives`, { credentials: "include" }).then(r => r.json()),
    enabled: !!id,
  });

  const { data: consultationsData, isLoading: consultationsLoading } = useQuery<{ items: any[]; total: number }>({
    queryKey: ["client-consultations", id],
    queryFn: () => fetch(`/api/consultations?clientId=${id}&limit=100`, { credentials: "include" }).then(r => r.json()),
    enabled: !!id && activeTab === "consultations",
  });

  const summaryQueryKey = ["client-summary", id, period, customStart, customEnd];
  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: summaryQueryKey,
    queryFn: () => {
      const params = new URLSearchParams({ period });
      if (period === "custom" && customStart) params.set("start", customStart);
      if (period === "custom" && customEnd) params.set("end", customEnd);
      return fetch(`/api/clients/${id}/summary?${params}`, { credentials: "include" }).then(r => r.json());
    },
    enabled: !!id,
  });

  const saveContractMutation = useMutation({
    mutationFn: (data: z.infer<typeof contractFormSchema>) =>
      fetch(`/api/clients/${id}/contract`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          contractNumber: data.contractNumber,
          title: data.contractNumber,
          startDate: data.startDate,
          endDate: data.endDate || null,
          hourlyRate: data.hourlyRate ? Number(data.hourlyRate) : null,
          subscriptionHours: data.subscriptionHours ? Number(data.subscriptionHours) : null,
          subscriptionAmount: data.subscriptionAmount ? Number(data.subscriptionAmount) : null,
          legalAreas: data.legalAreas ? data.legalAreas.split(",").map(s => s.trim()) : [],
          isActive: true,
          fileUrl: contractFileUrl,
        }),
      }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getGetClientQueryKey(id || "") });
      toast({ title: "Договор сохранён" });
      setEditContractOpen(false);
    },
    onError: () => toast({ title: "Ошибка", variant: "destructive" }),
  });

  const companyForm = useForm<z.infer<typeof companyFormSchema>>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: { companyName: "" },
  });

  const detailsForm = useForm<z.infer<typeof detailsFormSchema>>({
    resolver: zodResolver(detailsFormSchema),
    defaultValues: { contactPerson: "", position: "", email: "", phone: "", assignedLawyerId: null },
  });

  const contractForm = useForm<z.infer<typeof contractFormSchema>>({
    resolver: zodResolver(contractFormSchema),
    defaultValues: {},
  });

  const contract = (client as any)?.contract;

  const onEditDetailsOpen = (open: boolean) => {
    if (open && client) {
      const c = client as any;
      detailsForm.reset({
        contactPerson: c.contactPerson || "",
        position: c.position || "",
        email: c.email || "",
        phone: c.phone || "",
        assignedLawyerId: c.assignedLawyerId || null,
      });
    }
    setEditDetailsOpen(open);
  };

  const onEditContractOpen = (open: boolean) => {
    if (open && contract) {
      setContractFileUrl(contract.fileUrl || null);
      contractForm.reset({
        contractNumber: contract.contractNumber || contract.title || "",
        startDate: contract.startDate ? contract.startDate.substring(0, 10) : "",
        endDate: contract.endDate ? contract.endDate.substring(0, 10) : "",
        hourlyRate: contract.hourlyRate ? String(contract.hourlyRate) : "",
        subscriptionHours: contract.subscriptionHours ? String(contract.subscriptionHours) : "",
        subscriptionAmount: contract.subscriptionAmount ? String(contract.subscriptionAmount) : "",
        legalAreas: Array.isArray(contract.legalAreas) ? contract.legalAreas.join(", ") : (contract.legalAreas || ""),
        isActive: contract.isActive ?? true,
      });
    }
    setEditContractOpen(open);
  };

  const onSaveCompany = (values: z.infer<typeof companyFormSchema>) => {
    updateClient.mutate(
      { clientId: id || "", data: { companyName: values.companyName } as any },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetClientQueryKey(id || "") });
          toast({ title: "Название компании обновлено" });
          setEditCompanyOpen(false);
        },
        onError: () => toast({ title: "Ошибка", variant: "destructive" }),
      }
    );
  };

  const onSaveDetails = (values: z.infer<typeof detailsFormSchema>) => {
    const assignedLawyerId = values.assignedLawyerId === "unassigned" ? null : values.assignedLawyerId;
    updateClient.mutate(
      { clientId: id || "", data: { contactPerson: values.contactPerson, position: values.position, email: values.email, phone: values.phone, assignedLawyerId } as any },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetClientQueryKey(id || "") });
          toast({ title: "Данные обновлены" });
          setEditDetailsOpen(false);
        },
        onError: () => toast({ title: "Ошибка", variant: "destructive" }),
      }
    );
  };

  const onSaveContract = (values: z.infer<typeof contractFormSchema>) => {
    saveContractMutation.mutate(values);
  };

  const handleDownloadPdf = useCallback(() => {
    const c = client as any;
    if (!c || !contract) return;

    const lawyerName = c.assignedLawyerName || "Не назначен";
    const legalAreasText = Array.isArray(contract.legalAreas)
      ? contract.legalAreas.join(", ")
      : (contract.legalAreas || "—");

    const html = `
      <html><head><meta charset="UTF-8">
      <style>body{font-family:Arial,sans-serif;padding:40px}h1{font-size:20px}table{width:100%;border-collapse:collapse}td{padding:8px 12px;border-bottom:1px solid #eee}td:first-child{color:#666;width:200px}</style>
      </head><body>
      <h1>Договор — ${c.companyName}</h1>
      <table>
      <tr><td>Номер договора</td><td>${contract.contractNumber || contract.title || "—"}</td></tr>
      <tr><td>Дата заключения</td><td>${formatDate(contract.startDate)}</td></tr>
      <tr><td>Срок действия</td><td>${contract.endDate ? formatDate(contract.endDate) : "Бессрочно"}</td></tr>
      <tr><td>Ставка в час</td><td>${contract.hourlyRate ? formatAmount(Number(contract.hourlyRate)) : "—"}</td></tr>
      <tr><td>Абонемент</td><td>${contract.subscriptionHours ? "Да" : "Нет"}</td></tr>
      ${contract.subscriptionHours ? `<tr><td>Часов в абонементе</td><td>${contract.subscriptionHours} ч</td></tr>` : ""}
      ${contract.subscriptionAmount ? `<tr><td>Стоимость абонемента</td><td>${formatAmount(Number(contract.subscriptionAmount))} / мес</td></tr>` : ""}
      <tr><td>Области права</td><td>${legalAreasText}</td></tr>
      <tr><td>Ответственный юрист</td><td>${lawyerName}</td></tr>
      <tr><td>Статус клиента</td><td>${contract.isActive ? "Активен" : "Неактивен"}</td></tr>
      </table>
      </body></html>
    `;
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      win.print();
    }
  }, [client, contract]);

  if (clientLoading) {
    return (
      <AppLayout>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-40 w-full" />
        </div>
      </AppLayout>
    );
  }

  if (!client) return null;
  const c = client as any;

  const legalAreasDisplay = Array.isArray(contract?.legalAreas)
    ? contract.legalAreas.join(", ")
    : (contract?.legalAreas || "—");

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <Link href={backHref}>
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>

          <div className="flex items-center gap-2 flex-1">
            <h1 className="text-3xl font-bold tracking-tight">{c.companyName}</h1>
            {!readOnly && (
              <Dialog open={editCompanyOpen} onOpenChange={setEditCompanyOpen}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8" data-testid="btn-edit-company-name">
                    <Pencil className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Изменить название компании</DialogTitle>
                  </DialogHeader>
                  <Form {...companyForm}>
                    <form onSubmit={companyForm.handleSubmit(onSaveCompany)} className="space-y-4">
                      <FormField
                        control={companyForm.control}
                        name="companyName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Название компании</FormLabel>
                            <FormControl><Input {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button type="submit" className="w-full" disabled={updateClient.isPending}>Сохранить</Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            )}
          </div>

          <Badge variant={contract?.isActive ? "default" : "secondary"}>
            {contract?.isActive ? "Активен" : "Нет договора"}
          </Badge>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="overview">Обзор</TabsTrigger>
            <TabsTrigger value="consultations">Консультации</TabsTrigger>
            <TabsTrigger value="tasks">Задачи</TabsTrigger>
            <TabsTrigger value="documents">Документы</TabsTrigger>
            <TabsTrigger value="billing">Биллинг</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid md:grid-cols-2 gap-4">
              {/* Details card */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <CardTitle className="text-lg">Детали</CardTitle>
                  {!readOnly && (
                    <Dialog open={editDetailsOpen} onOpenChange={onEditDetailsOpen}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="gap-1.5">
                          <Edit2 className="h-3.5 w-3.5" /> Редактировать
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Редактировать детали</DialogTitle>
                        </DialogHeader>
                        <Form {...detailsForm}>
                          <form onSubmit={detailsForm.handleSubmit(onSaveDetails)} className="space-y-4">
                            <FormField
                              control={detailsForm.control}
                              name="contactPerson"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Контактное лицо</FormLabel>
                                  <FormControl><Input {...field} /></FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={detailsForm.control}
                              name="position"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Должность</FormLabel>
                                  <FormControl><Input {...field} /></FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={detailsForm.control}
                              name="email"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Email</FormLabel>
                                  <FormControl><Input {...field} /></FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={detailsForm.control}
                              name="phone"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Телефон</FormLabel>
                                  <FormControl><Input {...field} /></FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={detailsForm.control}
                              name="assignedLawyerId"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Ответственный юрист</FormLabel>
                                  <Select onValueChange={field.onChange} value={field.value || ""}>
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="Без юриста" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="unassigned">Без юриста</SelectItem>
                                      {(employees as any[])?.map((emp: any) => (
                                        <SelectItem key={emp.id} value={emp.userId || emp.id}>{emp.fullName}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <Button type="submit" className="w-full" disabled={updateClient.isPending}>Сохранить</Button>
                          </form>
                        </Form>
                      </DialogContent>
                    </Dialog>
                  )}
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-muted-foreground">Контактное лицо</span>
                    <span className="font-medium">{c.contactPerson || "—"}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-muted-foreground">Должность</span>
                    <span className="font-medium">{c.position || "—"}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-medium">{c.email || "—"}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-muted-foreground">Телефон</span>
                    <span className="font-medium">{c.phone || "—"}</span>
                  </div>
                  <div className="flex justify-between pb-2">
                    <span className="text-muted-foreground">Ответственный юрист</span>
                    <span className="font-medium">{c.assignedLawyerName || "Не назначен"}</span>
                  </div>
                  <div className="pt-2">
                    <Dialog open={repsOpen} onOpenChange={setRepsOpen}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="w-full gap-2">
                          <Users className="h-3.5 w-3.5" />
                          Другие представители
                          {representatives && representatives.length > 0 && (
                            <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-xs">{representatives.length}</Badge>
                          )}
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Другие представители — {c.companyName}</DialogTitle>
                        </DialogHeader>
                        {!representatives || representatives.length === 0 ? (
                          <p className="text-sm text-muted-foreground py-4 text-center">
                            Других представителей не зарегистрировано
                          </p>
                        ) : (
                          <div className="divide-y">
                            {representatives.map((rep: any) => (
                              <div key={rep.id} className="py-3 flex flex-col gap-0.5">
                                <span className="font-medium">{rep.fullName}</span>
                                {rep.position && (
                                  <span className="text-xs text-muted-foreground">{rep.position}</span>
                                )}
                                <div className="flex flex-wrap gap-3 mt-1 text-sm text-muted-foreground">
                                  {rep.phone && <span>📞 {rep.phone}</span>}
                                  {rep.email && <span>✉ {rep.email}</span>}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>

              {/* Activity summary */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Сводка</CardTitle>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(["month", "quarter", "half", "year", "custom"] as Period[]).map((p) => (
                      <Button
                        key={p}
                        variant={period === p ? "default" : "outline"}
                        size="sm"
                        className="h-7 text-xs px-2"
                        onClick={() => setPeriod(p)}
                      >
                        {periodLabels[p]}
                      </Button>
                    ))}
                  </div>
                  {period === "custom" && (
                    <div className="flex gap-2 mt-2">
                      <Input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="h-7 text-xs" />
                      <Input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="h-7 text-xs" />
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {summaryLoading ? <Skeleton className="h-20 w-full" /> : (
                    <>
                      <button
                        onClick={() => setActiveTab("consultations")}
                        className="w-full flex items-center justify-between p-3 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2 text-blue-700">
                          <MessageSquare className="h-4 w-4" />
                          <span className="text-sm font-medium">Консультаций в работе</span>
                        </div>
                        <span className="text-2xl font-bold text-blue-700">{summary?.activeConsultations ?? 0}</span>
                      </button>
                      <button
                        onClick={() => setActiveTab("consultations")}
                        className="w-full flex items-center justify-between p-3 rounded-lg bg-green-50 hover:bg-green-100 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2 text-green-700">
                          <CheckSquare className="h-4 w-4" />
                          <span className="text-sm font-medium">Завершённых консультаций</span>
                        </div>
                        <span className="text-2xl font-bold text-green-700">{summary?.closedConsultations ?? 0}</span>
                      </button>
                      <button
                        onClick={() => setActiveTab("billing")}
                        className="w-full flex items-center justify-between p-3 rounded-lg bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2 text-purple-700">
                          <Banknote className="h-4 w-4" />
                          <span className="text-sm font-medium">Биллинг</span>
                        </div>
                        <span className="text-lg font-bold text-purple-700">{formatAmount(summary?.billingAmount ?? 0)}</span>
                      </button>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Contract card */}
              <Card className="md:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                    <CardTitle className="text-lg">Договор</CardTitle>
                  </div>
                  <div className="flex gap-2">
                    {contract?.fileUrl && (
                      <a href={contract.fileUrl} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm" className="gap-1.5">
                          <Download className="h-3.5 w-3.5" /> Скачать договор
                        </Button>
                      </a>
                    )}
                    {contract && (
                      <Button variant="outline" size="sm" className="gap-1.5" onClick={handleDownloadPdf}>
                        <Download className="h-3.5 w-3.5" /> Скачать PDF
                      </Button>
                    )}
                    {!readOnly && (
                      <Dialog open={editContractOpen} onOpenChange={onEditContractOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-1.5">
                            <Edit2 className="h-3.5 w-3.5" /> Редактировать
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-lg">
                          <DialogHeader>
                            <DialogTitle>Редактировать договор</DialogTitle>
                          </DialogHeader>
                          <Form {...contractForm}>
                            <form onSubmit={contractForm.handleSubmit(onSaveContract)} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
                              <FormField
                                control={contractForm.control}
                                name="contractNumber"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Номер договора</FormLabel>
                                    <FormControl><Input placeholder="№ ЮК-2025-001" {...field} /></FormControl>
                                  </FormItem>
                                )}
                              />
                              <div className="grid grid-cols-2 gap-3">
                                <FormField
                                  control={contractForm.control}
                                  name="startDate"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Дата заключения</FormLabel>
                                      <FormControl><Input type="date" {...field} /></FormControl>
                                    </FormItem>
                                  )}
                                />
                                <FormField
                                  control={contractForm.control}
                                  name="endDate"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Срок действия до</FormLabel>
                                      <FormControl><Input type="date" {...field} /></FormControl>
                                    </FormItem>
                                  )}
                                />
                              </div>
                              <FormField
                                control={contractForm.control}
                                name="hourlyRate"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Ставка в час (₽)</FormLabel>
                                    <FormControl><Input type="number" placeholder="5000" {...field} /></FormControl>
                                  </FormItem>
                                )}
                              />
                              <div className="grid grid-cols-2 gap-3">
                                <FormField
                                  control={contractForm.control}
                                  name="subscriptionHours"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Часов в абонементе</FormLabel>
                                      <FormControl><Input type="number" placeholder="24" {...field} /></FormControl>
                                    </FormItem>
                                  )}
                                />
                                <FormField
                                  control={contractForm.control}
                                  name="subscriptionAmount"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Стоимость абонемента (₽/мес)</FormLabel>
                                      <FormControl><Input type="number" placeholder="120000" {...field} /></FormControl>
                                    </FormItem>
                                  )}
                                />
                              </div>
                              <FormField
                                control={contractForm.control}
                                name="legalAreas"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Области права (через запятую)</FormLabel>
                                    <FormControl><Input placeholder="Трудовое, Гражданское, Налоговое" {...field} /></FormControl>
                                  </FormItem>
                                )}
                              />
                              <div className="space-y-2">
                                <p className="text-sm font-medium">Файл договора</p>
                                {contractFileUrl && (
                                  <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/40">
                                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                                    <a href={contractFileUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary truncate flex-1 hover:underline">
                                      Загруженный договор
                                    </a>
                                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => setContractFileUrl(null)}>
                                      Удалить
                                    </Button>
                                  </div>
                                )}
                                <input
                                  ref={contractFileRef}
                                  type="file"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    setContractUploading(true);
                                    const form = new FormData();
                                    form.append("file", file);
                                    try {
                                      const res = await fetch("/api/upload", { method: "POST", body: form, credentials: "include" });
                                      const data = await res.json();
                                      setContractFileUrl(data.fileUrl);
                                    } finally {
                                      setContractUploading(false);
                                      if (contractFileRef.current) contractFileRef.current.value = "";
                                    }
                                  }}
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full gap-2"
                                  disabled={contractUploading}
                                  onClick={() => contractFileRef.current?.click()}
                                >
                                  <Download className="h-3.5 w-3.5 rotate-180" />
                                  {contractUploading ? "Загрузка..." : contractFileUrl ? "Заменить файл" : "Загрузить файл договора"}
                                </Button>
                              </div>
                              <Button type="submit" className="w-full" disabled={saveContractMutation.isPending}>
                                {saveContractMutation.isPending ? "Сохранение..." : "Сохранить"}
                              </Button>
                            </form>
                          </Form>
                        </DialogContent>
                      </Dialog>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {!contract ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">
                      Договор не заключён.{!readOnly && " Нажмите «Редактировать» чтобы добавить."}
                    </p>
                  ) : (
                    <div className="grid md:grid-cols-2 gap-x-8 gap-y-0 text-sm">
                      {[
                        ["Номер договора", contract.contractNumber || contract.title || "—"],
                        ["Дата заключения", formatDate(contract.startDate)],
                        ["Срок действия", contract.endDate ? formatDate(contract.endDate) : "Бессрочно"],
                        ["Ставка в час", contract.hourlyRate ? `${Number(contract.hourlyRate).toLocaleString("ru-RU")} ₽` : "—"],
                        ["Абонемент", contract.subscriptionHours ? "Да" : "Нет"],
                        ["Часов в абонементе", contract.subscriptionHours ? `${contract.subscriptionHours} ч` : "—"],
                        ["Стоимость абонемента", contract.subscriptionAmount ? `${Number(contract.subscriptionAmount).toLocaleString("ru-RU")} ₽ / мес` : "—"],
                        ["Области права", legalAreasDisplay],
                        ["Ответственный юрист", c.assignedLawyerName || "Не назначен"],
                        ["Статус клиента", contract.isActive ? "Активен" : "Неактивен"],
                      ].map(([label, value]) => (
                        <div key={label} className="flex justify-between border-b py-2">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="font-medium text-right">{value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="consultations">
            <div className="flex flex-col gap-3">
              {consultationsLoading ? (
                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
              ) : !consultationsData?.items?.length ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    Консультаций пока нет
                  </CardContent>
                </Card>
              ) : (
                consultationsData.items.map((cons: any) => {
                  const sl = consultationStatusLabel[cons.status] ?? { text: cons.status, cls: "bg-gray-100 text-gray-800" };
                  const card = (
                    <Card className={`${consultationLinkBase ? "hover:shadow-md transition-shadow cursor-pointer hover:border-primary/30" : ""}`}>
                      <CardContent className="px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm leading-snug">{cons.title}</p>
                            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${sl.cls}`}>{sl.text}</span>
                              {cons.topicName && (
                                <span className="text-xs text-muted-foreground">{cons.topicName}</span>
                              )}
                              {cons.assignedLawyerName && (
                                <span className="text-xs text-muted-foreground">Юрист: <span className="text-foreground">{cons.assignedLawyerName}</span></span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {new Date(cons.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                            </div>
                            {cons.messagesCount > 0 && (
                              <div className="flex items-center gap-1">
                                <MessageSquare className="h-3 w-3" />
                                {cons.messagesCount}
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                  return consultationLinkBase ? (
                    <Link key={cons.id} href={`${consultationLinkBase}/${cons.id}`}>
                      {card}
                    </Link>
                  ) : (
                    <div key={cons.id}>{card}</div>
                  );
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="tasks">
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Раздел задач (в разработке)
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents">
            <DocumentsTab clientId={id || ""} consultationLinkBase={consultationLinkBase} />
          </TabsContent>

          <TabsContent value="billing">
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Раздел биллинга (в разработке)
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
