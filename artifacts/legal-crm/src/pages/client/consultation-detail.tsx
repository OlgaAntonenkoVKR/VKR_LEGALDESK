import { useState, useRef, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useGetConsultation,
  useListConsultationMessages,
  useAddConsultationMessage,
  getListConsultationMessagesQueryKey,
  getGetConsultationQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { ArrowLeft, Send, Paperclip, FileText, User, Scale, Download, XCircle, X, RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  open:        { label: "Новая",        cls: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900" },
  in_progress: { label: "В работе",     cls: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900" },
  resumed:     { label: "Возобновлена", cls: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900" },
  closed:      { label: "Завершена",    cls: "bg-green-50 text-green-800 border-green-200 dark:bg-green-950/30 dark:text-green-300 dark:border-green-900" },
  archived:    { label: "Архив",        cls: "text-muted-foreground" },
  cancelled:   { label: "Отменена",     cls: "bg-gray-100 text-gray-600 border-gray-300 dark:bg-gray-900/40 dark:text-gray-400 dark:border-gray-700" },
};

const LEGAL_AREA_LABELS: Record<string, string> = {
  labor: "Трудовое право",
  civil: "Гражданское право",
  tax: "Налоговое право",
  corporate: "Корпоративное право",
  other: "Другое",
};

function formatFileSize(bytes?: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export default function ClientConsultationDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [pendingFile, setPendingFile] = useState<{ file: File; url: string; name: string; size: number } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: consultation, isLoading: consLoading } = useGetConsultation(id ?? "", {
    query: { enabled: !!id, queryKey: getGetConsultationQueryKey(id ?? "") },
  });

  const { data: messages = [], isLoading: msgsLoading } = useListConsultationMessages(id ?? "", {
    query: { enabled: !!id, refetchInterval: 15000, queryKey: getListConsultationMessagesQueryKey(id ?? "") },
  });

  const addMessage = useAddConsultationMessage();

  const cancelMutation = useMutation({
    mutationFn: () =>
      fetch(`/api/consultations/${id}/cancel`, { method: "POST", credentials: "include" }).then((r) => r.json()),
    onSuccess: () => {
      toast({ title: "Консультация отменена" });
      setCancelOpen(false);
      queryClient.invalidateQueries({ queryKey: getGetConsultationQueryKey(id ?? "") });
      queryClient.invalidateQueries({ queryKey: getListConsultationMessagesQueryKey(id ?? "") });
    },
    onError: () => toast({ title: "Ошибка при отмене", variant: "destructive" }),
  });

  const resumeMutation = useMutation({
    mutationFn: () =>
      fetch(`/api/consultations/${id}/resume`, { method: "POST", credentials: "include" }).then((r) => r.json()),
    onSuccess: () => {
      toast({ title: "Консультация возобновлена" });
      queryClient.invalidateQueries({ queryKey: getGetConsultationQueryKey(id ?? "") });
      queryClient.invalidateQueries({ queryKey: getListConsultationMessagesQueryKey(id ?? "") });
    },
    onError: () => toast({ title: "Ошибка при возобновлении", variant: "destructive" }),
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
      if (!res.ok) throw new Error("Upload failed");
      const { fileUrl, fileName, fileSize } = await res.json();
      setPendingFile({ file, url: fileUrl, name: fileName, size: fileSize });
    } catch {
      toast({ title: "Ошибка загрузки файла", variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleSend() {
    if ((!text.trim() && !pendingFile) || !id) return;
    addMessage.mutate(
      {
        consultationId: id,
        data: {
          content: text.trim() || (pendingFile ? pendingFile.name : ""),
          ...(pendingFile ? { fileUrl: pendingFile.url, fileName: pendingFile.name, fileSize: pendingFile.size } : {}),
        } as any,
      },
      {
        onSuccess: () => {
          setText("");
          setPendingFile(null);
          queryClient.invalidateQueries({ queryKey: getListConsultationMessagesQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetConsultationQueryKey(id) });
        },
        onError: () => toast({ title: "Ошибка отправки", variant: "destructive" }),
      }
    );
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSend();
    }
  }

  const statusStr = consultation?.status as string;
  const isClosed = consultation && ["closed", "archived", "cancelled"].includes(statusStr);
  const isCancelled = statusStr === "cancelled";
  const canCancel = consultation && !["closed", "archived", "cancelled"].includes(statusStr);

  if (consLoading) {
    return (
      <AppLayout>
        <div className="flex flex-col gap-4 max-w-4xl mx-auto">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-[500px] w-full rounded-xl" />
        </div>
      </AppLayout>
    );
  }

  if (!consultation) {
    return (
      <AppLayout>
        <div className="text-center py-16 text-muted-foreground">Консультация не найдена</div>
      </AppLayout>
    );
  }

  const statusCfg = STATUS_CONFIG[statusStr] ?? { label: statusStr, cls: "" };

  return (
    <AppLayout>
      <div className="flex flex-col gap-5 max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex items-start gap-3">
          <Link href="/client/consultations">
            <Button variant="outline" size="icon" className="shrink-0 mt-0.5">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2 flex-wrap">
              <h1 className="text-xl font-bold leading-tight flex-1">{consultation.title}</h1>
              <Badge variant="outline" className={`text-xs font-medium ${statusCfg.cls}`}>
                {statusCfg.label}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {LEGAL_AREA_LABELS[consultation.legalArea] ?? consultation.legalArea}
              {" · "}
              Запрос от {format(new Date(consultation.createdAt), "d MMMM yyyy", { locale: ru })}
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-[1fr_260px] gap-5 items-start">

          {/* CHAT AREA */}
          <div className="flex flex-col rounded-xl border bg-card overflow-hidden" style={{ minHeight: 500 }}>
            <div className="px-4 py-3 border-b bg-muted/20 flex items-center gap-2">
              <Scale className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">История переписки</span>
              {messages.length > 0 && (
                <span className="ml-auto text-xs text-muted-foreground">{messages.length} сообщ.</span>
              )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-auto p-4 flex flex-col gap-4" style={{ maxHeight: 480 }}>
              {msgsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className={`h-16 w-3/4 rounded-xl ${i % 2 ? "self-end" : ""}`} />)}
                </div>
              ) : messages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-muted-foreground gap-2 py-12">
                  <Scale className="h-8 w-8 opacity-20" />
                  <p className="text-sm">Переписка пока пуста</p>
                  <p className="text-xs">Напишите вопрос юристу</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isClient = msg.authorRole === "client";
                  const isSystem = (msg as any).source === "system" || msg.authorName === "Система";
                  const hasFile = !!(msg as any).fileUrl;

                  if (isSystem) {
                    return (
                      <div key={msg.id} className="flex justify-center">
                        <div className="rounded-full bg-muted px-4 py-1.5 text-xs text-muted-foreground max-w-[90%] text-center">
                          {msg.content}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col gap-1 max-w-[80%] ${isClient ? "self-end items-end" : "self-start items-start"}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <div className={`flex items-center justify-center h-5 w-5 rounded-full shrink-0 ${isClient ? "bg-primary/20 order-last" : "bg-muted"}`}>
                          <User className="h-3 w-3 text-muted-foreground" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">{msg.authorName}</span>
                        <span className="text-[10px] text-muted-foreground/60">
                          {format(new Date(msg.createdAt), "d MMM, HH:mm", { locale: ru })}
                        </span>
                      </div>

                      {hasFile ? (
                        <a
                          href={(msg as any).fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-sm no-underline transition-colors hover:bg-muted/80 ${
                            isClient ? "bg-primary/10 border-primary/20" : "bg-muted border-border"
                          }`}
                        >
                          <FileText className="h-5 w-5 text-primary shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium truncate max-w-[200px]">{(msg as any).fileName || msg.content}</p>
                            {(msg as any).fileSize && (
                              <p className="text-xs text-muted-foreground">{formatFileSize((msg as any).fileSize)}</p>
                            )}
                          </div>
                          <Download className="h-4 w-4 text-muted-foreground shrink-0 ml-1" />
                        </a>
                      ) : (
                        <div
                          className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isClient
                              ? "bg-primary text-primary-foreground rounded-tr-sm"
                              : "bg-muted rounded-tl-sm"
                          }`}
                        >
                          {msg.content}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input / closed notice */}
            {isClosed ? (
              <div className="px-4 py-4 border-t bg-muted/10 flex flex-col items-center gap-3 text-center">
                <p className="text-sm text-muted-foreground">
                  {isCancelled
                    ? "Консультация отменена."
                    : "Консультация завершена."}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={resumeMutation.isPending}
                  onClick={() => resumeMutation.mutate()}
                >
                  <RotateCcw className="h-4 w-4" />
                  Возобновить консультацию
                </Button>
              </div>
            ) : (
              <div className="p-3 border-t bg-muted/10 space-y-2">
                {/* Pending file preview */}
                {pendingFile && (
                  <div className="flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-sm">
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <span className="flex-1 truncate font-medium">{pendingFile.name}</span>
                    <span className="text-xs text-muted-foreground mr-1">{formatFileSize(pendingFile.size)}</span>
                    <button onClick={() => setPendingFile(null)} className="text-muted-foreground hover:text-foreground">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <div className="flex gap-2 items-end">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFileSelect}
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.txt"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0 h-10 w-10"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    title="Прикрепить файл"
                  >
                    <Paperclip className={`h-4 w-4 ${uploading ? "animate-pulse text-primary" : ""}`} />
                  </Button>
                  <Textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Напишите сообщение... (Ctrl+Enter для отправки)"
                    className="min-h-[72px] max-h-40 resize-none bg-background text-sm"
                  />
                  <Button
                    onClick={handleSend}
                    disabled={(!text.trim() && !pendingFile) || addMessage.isPending || uploading}
                    size="icon"
                    className="h-10 w-10 shrink-0"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR */}
          <div className="flex flex-col gap-4">
            {/* Request details */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Детали запроса
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">Сфера</span>
                  <span className="font-medium text-right">{LEGAL_AREA_LABELS[consultation.legalArea] ?? consultation.legalArea}</span>
                </div>
                {consultation.topicName && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground shrink-0">Тема</span>
                    <span className="font-medium text-right">{consultation.topicName}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">Дата запроса</span>
                  <span className="font-medium">{format(new Date(consultation.createdAt), "d MMM yyyy", { locale: ru })}</span>
                </div>
                {consultation.updatedAt && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground shrink-0">Обновлено</span>
                    <span className="font-medium">{format(new Date(consultation.updatedAt), "d MMM yyyy", { locale: ru })}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">Юрист</span>
                  <span className="font-medium text-right">{consultation.assignedLawyerName ?? "Назначается"}</span>
                </div>
                {consultation.hoursSpent != null && consultation.hoursSpent > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground shrink-0">Затрачено</span>
                    <span className="font-medium">{consultation.hoursSpent} ч</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Cancel button */}
            {canCancel && (
              <Button
                variant="outline"
                className="w-full gap-2 text-destructive border-destructive/30 hover:bg-destructive/10 hover:border-destructive/50"
                onClick={() => setCancelOpen(true)}
              >
                <XCircle className="h-4 w-4" />
                Отменить консультацию
              </Button>
            )}

            {/* New consultation CTA */}
            <Link href="/client/consultations/new">
              <div className="flex items-center gap-3 rounded-xl border-2 border-dashed border-primary/30 hover:border-primary/50 bg-primary/5 hover:bg-primary/10 transition-all cursor-pointer p-3 group">
                <FileText className="h-4 w-4 text-primary shrink-0" />
                <p className="text-sm font-medium text-primary">Новый запрос</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Cancel confirmation dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Отменить консультацию?</DialogTitle>
            <DialogDescription>
              Консультация будет переведена в статус «Отменена» и не будет учитываться в биллинге.
              Это действие нельзя отменить.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm font-medium border rounded-lg p-3 bg-muted/30">{consultation?.title}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Не отменять
            </Button>
            <Button
              variant="destructive"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending ? "Отмена..." : "Отменить консультацию"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
