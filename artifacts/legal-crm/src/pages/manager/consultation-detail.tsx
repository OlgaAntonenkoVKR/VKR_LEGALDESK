import { useState, useRef, useEffect } from "react";
import { useParams, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Send, User, Paperclip, FileText, Download, X, UserCheck, Briefcase } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useListEmployees } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Consultation {
  id: string;
  title: string;
  status: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  topicName: string | null;
  assignedLawyerId: string | null;
  assignedLawyerName: string | null;
  createdAt: string;
  dueDate: string | null;
}

interface Message {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  source: string;
  fileUrl?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  createdAt: string;
}

const statusLabel: Record<string, { text: string; cls: string }> = {
  open: { text: "Новая", cls: "bg-blue-100 text-blue-800" },
  resumed: { text: "Возобновлена", cls: "bg-orange-100 text-orange-800" },
  in_progress: { text: "В работе", cls: "bg-amber-100 text-amber-800" },
  closed: { text: "Завершена", cls: "bg-green-100 text-green-800" },
  archived: { text: "Архив", cls: "bg-gray-100 text-gray-800" },
};

function formatDateTime(dateStr: string) {
  return new Date(dateStr).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function formatDateInput(dateStr: string | null | undefined) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}
function formatFileSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

export default function ManagerConsultationDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [msgText, setMsgText] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [assignLawyerId, setAssignLawyerId] = useState("");
  const [assignDueDate, setAssignDueDate] = useState("");
  const [showAssignPanel, setShowAssignPanel] = useState(false);
  const [takeToWorkDueDate, setTakeToWorkDueDate] = useState("");
  const [showTakePanel, setShowTakePanel] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const [billingDesc, setBillingDesc] = useState("");
  const [billingHours, setBillingHours] = useState("0");
  const [billingMinutes, setBillingMinutes] = useState("0");
  const [notBillable, setNotBillable] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: consultation, isLoading } = useQuery<Consultation>({
    queryKey: ["consultation", id],
    queryFn: () => fetch(`/api/consultations/${id}`, { credentials: "include" }).then(r => r.json()),
    enabled: !!id,
  });

  const { data: messages = [], isLoading: msgsLoading } = useQuery<Message[]>({
    queryKey: ["consultation-messages", id],
    queryFn: () =>
      fetch(`/api/consultations/${id}/messages`, { credentials: "include" })
        .then(r => r.json())
        .then(d => Array.isArray(d) ? d : []),
    enabled: !!id,
    refetchInterval: 15000,
  });

  const { data: employees } = useListEmployees();

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  useEffect(() => {
    if (consultation) {
      setAssignLawyerId(consultation.assignedLawyerId ?? "");
      setAssignDueDate(consultation.dueDate ? consultation.dueDate.substring(0, 10) : "");
    }
  }, [consultation]);

  const assignMutation = useMutation({
    mutationFn: () =>
      fetch(`/api/consultations/${id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ lawyerId: assignLawyerId, dueDate: assignDueDate || undefined }),
      }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consultation", id] });
      queryClient.invalidateQueries({ queryKey: ["consultation-messages", id] });
      queryClient.invalidateQueries({ queryKey: ["manager-consultations-kanban"] });
      toast({ title: "Консультация назначена" });
      setShowAssignPanel(false);
    },
    onError: () => toast({ title: "Ошибка при назначении", variant: "destructive" }),
  });

  const sendMsgMutation = useMutation({
    mutationFn: (payload: { content?: string; fileUrl?: string; fileName?: string; fileSize?: number }) =>
      fetch(`/api/consultations/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consultation-messages", id] });
      queryClient.invalidateQueries({ queryKey: ["consultation", id] });
      setMsgText("");
      setPendingFile(null);
      setBillingOpen(true);
    },
    onError: () => toast({ title: "Ошибка при отправке", variant: "destructive" }),
  });

  const billingMutation = useMutation({
    mutationFn: () =>
      fetch(`/api/consultations/${id}/billing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          description: billingDesc,
          hours: Number(billingHours),
          minutes: Number(billingMinutes),
          notBillable,
        }),
      }).then(r => r.json()),
    onSuccess: () => {
      setBillingOpen(false);
      setBillingDesc("");
      setBillingHours("0");
      setBillingMinutes("0");
      setNotBillable(false);
      queryClient.invalidateQueries({ queryKey: ["consultation", id] });
      queryClient.invalidateQueries({ queryKey: ["manager-consultations-kanban"] });
      toast({ title: notBillable ? "Отмечено без биллинга — консультация закрыта" : "Биллинг записан — консультация закрыта" });
    },
    onError: () => toast({ title: "Ошибка биллинга", variant: "destructive" }),
  });

  const handleSend = async () => {
    if (!msgText.trim() && !pendingFile) return;
    if (pendingFile) {
      setUploading(true);
      try {
        const form = new FormData();
        form.append("file", pendingFile);
        const res = await fetch("/api/upload", { method: "POST", credentials: "include", body: form });
        if (!res.ok) throw new Error("Upload failed");
        const { fileUrl, fileName, fileSize } = await res.json();
        sendMsgMutation.mutate({ content: msgText.trim() || undefined, fileUrl, fileName, fileSize });
      } catch {
        toast({ title: "Ошибка загрузки файла", variant: "destructive" });
      } finally {
        setUploading(false);
      }
    } else {
      sendMsgMutation.mutate({ content: msgText.trim() });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleSend();
  };
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setPendingFile(file);
    e.target.value = "";
  };

  const takeToWorkMutation = useMutation({
    mutationFn: () =>
      fetch(`/api/consultations/${id}/take-to-work`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ dueDate: takeToWorkDueDate || undefined }),
      }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consultation", id] });
      queryClient.invalidateQueries({ queryKey: ["consultation-messages", id] });
      queryClient.invalidateQueries({ queryKey: ["manager-consultations-kanban"] });
      toast({ title: "Консультация взята в работу" });
      setShowTakePanel(false);
    },
    onError: () => toast({ title: "Ошибка", variant: "destructive" }),
  });

  const canReply = consultation && consultation.status !== "closed" && consultation.status !== "archived";
  const isSending = sendMsgMutation.isPending || uploading;

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-48 w-full" />
        </div>
      </AppLayout>
    );
  }
  if (!consultation) return null;

  const sl = statusLabel[consultation.status] ?? { text: consultation.status, cls: "bg-gray-100 text-gray-800" };

  return (
    <AppLayout>
      <div className="flex flex-col gap-4 max-w-3xl mx-auto">
        <div className="flex items-center gap-3">
          <Link href="/manager/consultations">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold truncate">{consultation.title}</h1>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${sl.cls}`}>{sl.text}</span>
              <span className="text-xs text-muted-foreground">Клиент: <span className="font-medium text-foreground">{consultation.clientName}</span></span>
              {consultation.topicName && (
                <span className="text-xs text-muted-foreground">Тема: <span className="font-medium text-foreground">{consultation.topicName}</span></span>
              )}
            </div>
          </div>
        </div>

        <Card className="py-0">
          <CardContent className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground">Получен:</span>{" "}
              <span className="font-medium">{formatDateTime(consultation.createdAt)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Срок ответа:</span>{" "}
              <span className="font-medium">{formatDateInput(consultation.dueDate)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Юрист:</span>{" "}
              <span className="font-medium">{consultation.assignedLawyerName || "Не назначен"}</span>
            </div>
          </CardContent>
        </Card>

        {/* Take to work panel — for open/resumed consultations */}
        {(consultation.status === "open" || consultation.status === "resumed") && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="px-4 py-3">
              {!showTakePanel ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-amber-600" />
                    <span className="text-sm text-amber-800 font-medium">Взять консультацию в работу самостоятельно</span>
                  </div>
                  <Button size="sm" variant="outline" className="border-amber-300 text-amber-700 hover:bg-amber-100"
                    onClick={() => setShowTakePanel(true)}>
                    Взять в работу
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-medium text-amber-800">Взять в работу</p>
                  <div className="flex items-end gap-2 flex-wrap">
                    <div className="flex-1 min-w-[160px]">
                      <label className="text-xs text-amber-700 font-medium mb-1 block">Срок ответа</label>
                      <Input
                        type="date"
                        value={takeToWorkDueDate}
                        onChange={e => setTakeToWorkDueDate(e.target.value)}
                        className="h-8 text-sm bg-white"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="border-amber-300"
                        onClick={() => setShowTakePanel(false)}>Отмена</Button>
                      <Button size="sm" className="bg-amber-600 hover:bg-amber-700"
                        disabled={takeToWorkMutation.isPending}
                        onClick={() => takeToWorkMutation.mutate()}>
                        {takeToWorkMutation.isPending ? "..." : "Подтвердить"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Assign panel */}
        {consultation.status !== "closed" && consultation.status !== "archived" && (
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="px-4 py-3">
              {!showAssignPanel ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-blue-600" />
                    <span className="text-sm text-blue-800 font-medium">
                      {consultation.assignedLawyerName
                        ? `Назначен: ${consultation.assignedLawyerName}`
                        : "Юрист не назначен"}
                    </span>
                  </div>
                  <Button size="sm" variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-100"
                    onClick={() => setShowAssignPanel(true)}>
                    {consultation.assignedLawyerName ? "Переназначить" : "Назначить юриста"}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-medium text-blue-800">Назначить юриста</p>
                  <div className="flex items-end gap-2 flex-wrap">
                    <div className="flex-1 min-w-[160px]">
                      <label className="text-xs text-blue-700 font-medium mb-1 block">Юрист</label>
                      <Select value={assignLawyerId} onValueChange={setAssignLawyerId}>
                        <SelectTrigger className="bg-white h-8 text-sm">
                          <SelectValue placeholder="Выберите юриста" />
                        </SelectTrigger>
                        <SelectContent>
                          {employees?.filter(e => e.userId).map(e => (
                            <SelectItem key={e.userId!} value={e.userId!}>{e.fullName}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <label className="text-xs text-blue-700 font-medium mb-1 block">Срок ответа</label>
                      <Input
                        type="date"
                        value={assignDueDate}
                        onChange={e => setAssignDueDate(e.target.value)}
                        className="h-8 text-sm bg-white"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="border-blue-300"
                        onClick={() => setShowAssignPanel(false)}>Отмена</Button>
                      <Button size="sm" disabled={!assignLawyerId || assignMutation.isPending}
                        onClick={() => assignMutation.mutate()}>
                        {assignMutation.isPending ? "..." : "Назначить"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Chat */}
        <Card className="flex flex-col min-h-0">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm text-muted-foreground">Переписка</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 flex flex-col gap-3 max-h-[420px] overflow-y-auto">
            {msgsLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : messages.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Сообщений пока нет</p>
            ) : (
              messages.map(msg => {
                const isSystem = msg.source === "system";
                const isManager = msg.authorRole === "lawyer" || msg.authorRole === "manager";
                const isMe = msg.authorId === user?.id;
                if (isSystem) {
                  return (
                    <div key={msg.id} className="flex justify-center">
                      <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full max-w-md text-center">
                        {msg.content}
                      </span>
                    </div>
                  );
                }
                return (
                  <div key={msg.id} className={`flex flex-col gap-0.5 ${isManager ? "items-end" : "items-start"}`}>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {!isManager && <User className="h-3 w-3" />}
                      <span className="font-medium">{isMe ? "Вы" : msg.authorName}</span>
                      <span>·</span>
                      <span>{formatDateTime(msg.createdAt)}</span>
                    </div>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                      isManager
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-muted rounded-tl-sm"
                    }`}>
                      {msg.fileUrl ? (
                        <div className="flex flex-col gap-1.5">
                          <a href={msg.fileUrl} target="_blank" rel="noopener noreferrer"
                            className={`flex items-center gap-2 underline underline-offset-2 ${isManager ? "text-primary-foreground/90" : "text-foreground"}`}>
                            <FileText className="h-4 w-4 shrink-0" />
                            <span className="truncate max-w-[200px]">{msg.fileName || msg.content}</span>
                            <Download className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          </a>
                          {msg.fileSize && (
                            <span className={`text-xs ${isManager ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                              {formatFileSize(msg.fileSize)}
                            </span>
                          )}
                          {msg.content && msg.content !== msg.fileName && (
                            <p className="mt-1 text-sm">{msg.content}</p>
                          )}
                        </div>
                      ) : (
                        msg.content
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </CardContent>
        </Card>

        {/* Reply input */}
        {canReply && (
          <Card>
            <CardContent className="px-4 py-3 flex flex-col gap-2">
              {pendingFile && (
                <div className="flex items-center gap-2 p-2 bg-muted rounded-lg text-sm">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="flex-1 truncate">{pendingFile.name}</span>
                  <span className="text-xs text-muted-foreground">{formatFileSize(pendingFile.size)}</span>
                  <button onClick={() => setPendingFile(null)} className="text-muted-foreground hover:text-foreground">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <Textarea
                placeholder="Введите сообщение... (Ctrl+Enter для отправки)"
                value={msgText}
                onChange={e => setMsgText(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={3}
                className="resize-none"
                disabled={isSending}
              />
              <div className="flex items-center justify-between">
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />
                <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground"
                  onClick={() => fileInputRef.current?.click()} disabled={isSending}>
                  <Paperclip className="h-4 w-4" />
                  Прикрепить файл
                </Button>
                <Button size="sm" className="gap-1.5"
                  disabled={(!msgText.trim() && !pendingFile) || isSending} onClick={handleSend}>
                  <Send className="h-3.5 w-3.5" />
                  {isSending ? "Отправка..." : "Отправить"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Billing dialog */}
      <Dialog open={billingOpen} onOpenChange={setBillingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Учёт времени по консультации</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
              <input
                type="checkbox"
                id="not-billable"
                className="h-4 w-4"
                checked={notBillable}
                onChange={e => setNotBillable(e.target.checked)}
              />
              <label htmlFor="not-billable" className="text-sm font-medium cursor-pointer">
                Услуга не оказывалась (обычная переписка)
              </label>
            </div>

            {!notBillable && (
              <>
                <div>
                  <label className="text-sm font-medium mb-1 block">Наименование услуги</label>
                  <Input
                    placeholder="Юридическая консультация"
                    value={billingDesc}
                    onChange={e => setBillingDesc(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Часы</label>
                    <Input
                      type="number"
                      min="0"
                      value={billingHours}
                      onChange={e => setBillingHours(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Минуты</label>
                    <Input
                      type="number"
                      min="0"
                      max="59"
                      value={billingMinutes}
                      onChange={e => setBillingMinutes(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <Button
              className="w-full"
              disabled={billingMutation.isPending}
              onClick={() => billingMutation.mutate()}
            >
              {billingMutation.isPending ? "Сохранение..." : "Сохранить"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
