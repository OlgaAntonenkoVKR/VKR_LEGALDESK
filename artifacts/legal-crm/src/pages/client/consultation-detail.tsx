import { useState, useRef, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  useGetConsultation,
  useListConsultationMessages,
  useAddConsultationMessage,
  getListConsultationMessagesQueryKey,
  getGetConsultationQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Send, Paperclip, FileText, User, Scale } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  open:        { label: "Новая",        cls: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900" },
  in_progress: { label: "В работе",     cls: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900" },
  resumed:     { label: "Возобновлена", cls: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900" },
  closed:      { label: "Завершена",    cls: "bg-green-50 text-green-800 border-green-200 dark:bg-green-950/30 dark:text-green-300 dark:border-green-900" },
  archived:    { label: "Архив",        cls: "text-muted-foreground" },
};

const LEGAL_AREA_LABELS: Record<string, string> = {
  labor: "Трудовое право",
  civil: "Гражданское право",
  tax: "Налоговое право",
  corporate: "Корпоративное право",
  other: "Другое",
};

export default function ClientConsultationDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: consultation, isLoading: consLoading } = useGetConsultation(id ?? "", {
    query: { enabled: !!id, queryKey: getGetConsultationQueryKey(id ?? "") },
  });

  const { data: messages = [], isLoading: msgsLoading } = useListConsultationMessages(id ?? "", {
    query: { enabled: !!id, refetchInterval: 15000, queryKey: getListConsultationMessagesQueryKey(id ?? "") },
  });

  const addMessage = useAddConsultationMessage();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleSend() {
    if (!text.trim() || !id) return;
    addMessage.mutate(
      { consultationId: id, data: { content: text.trim() } },
      {
        onSuccess: () => {
          setText("");
          queryClient.invalidateQueries({ queryKey: getListConsultationMessagesQueryKey(id) });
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

  const isClosed = consultation && ["closed", "archived"].includes(consultation.status as string);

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

  const statusCfg = STATUS_CONFIG[consultation.status as string] ?? { label: consultation.status, cls: "" };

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
                  const isSystem = msg.authorName === "Система";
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
                      <div
                        className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                          isClient
                            ? "bg-primary text-primary-foreground rounded-tr-sm"
                            : "bg-muted rounded-tl-sm"
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            {isClosed ? (
              <div className="px-4 py-3 border-t bg-muted/10 text-center text-sm text-muted-foreground">
                Консультация завершена. Если у вас есть новый вопрос —{" "}
                <Link href="/client/consultations/new" className="text-primary underline underline-offset-2">
                  создайте новый запрос
                </Link>
              </div>
            ) : (
              <div className="p-3 border-t bg-muted/10">
                <div className="flex gap-2 items-end">
                  <Textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Напишите сообщение... (Ctrl+Enter для отправки)"
                    className="min-h-[72px] max-h-40 resize-none bg-background text-sm"
                  />
                  <Button
                    onClick={handleSend}
                    disabled={!text.trim() || addMessage.isPending}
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

            {/* Documents */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    Документы
                  </CardTitle>
                  <Paperclip className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                {(consultation.documentsCount ?? 0) === 0 ? (
                  <p className="text-sm text-muted-foreground">Нет прикреплённых документов</p>
                ) : (
                  <p className="text-sm text-muted-foreground">{consultation.documentsCount} документ(а)</p>
                )}
              </CardContent>
            </Card>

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
    </AppLayout>
  );
}
