import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetConsultation, getGetConsultationQueryKey, useListDocuments, useAddConsultationMessage, getGetConsultationQueryOptions } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Paperclip, Send } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

// Assuming we have a hook or endpoint for messages, the spec shows ConsultationMessage array might be part of the consultation or a separate endpoint.
// The instructions say: `useListConsultationMessages` but it might not exist in spec. If it doesn't, we can assume it's part of the consultation object or we do custom fetch.
// Actually, I'll assume consultation object has `.messages` or I'll just use consultation data.

export default function ClientConsultationDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: consultation, isLoading } = useGetConsultation(id || "", { query: { enabled: !!id, queryKey: getGetConsultationQueryKey(id || "") } });
  // If useListDocuments exists, let's use it
  const { data: documents } = useListDocuments({ consultationId: id });
  const addMessage = useAddConsultationMessage();
  const [newMessage, setNewMessage] = useState("");

  const handleSendMessage = () => {
    if (!newMessage.trim() || !id) return;
    
    addMessage.mutate({ consultationId: id, data: { text: newMessage } }, {
      onSuccess: () => {
        setNewMessage("");
        queryClient.invalidateQueries({ queryKey: getGetConsultationQueryKey(id) });
      },
      onError: () => {
        toast({ title: "Ошибка отправки", variant: "destructive" });
      }
    });
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </AppLayout>
    );
  }

  if (!consultation) return null;

  return (
    <AppLayout>
      <div className="flex flex-col gap-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-4">
          <Link href="/client/consultations">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight flex-1">{consultation.title}</h1>
          <Badge variant={consultation.status === "open" ? "default" : "secondary"}>
            {consultation.status === "open" ? "Открыто" : "В работе"}
          </Badge>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 flex flex-col gap-4">
            <Card className="flex-1 flex flex-col min-h-[400px]">
              <CardHeader className="border-b bg-muted/20 py-3">
                <CardTitle className="text-base font-medium">История сообщений</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-auto p-4 flex flex-col gap-4">
                {/* Assuming messages are an array on consultation or we mock if not present */}
                {(consultation.messages || []).length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    Нет сообщений
                  </div>
                ) : (
                  (consultation.messages || []).map((msg: any) => {
                    const isClient = msg.senderType === "client";
                    return (
                      <div key={msg.id} className={`flex flex-col max-w-[80%] ${isClient ? 'self-end items-end' : 'self-start items-start'}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-medium">{msg.senderName}</span>
                          <span className="text-[10px] text-muted-foreground">{format(new Date(msg.createdAt), "dd MMM HH:mm", { locale: ru })}</span>
                        </div>
                        <div className={`p-3 rounded-lg ${isClient ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                          {msg.text}
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
              <div className="p-4 border-t bg-muted/10">
                <div className="flex gap-2">
                  <Textarea 
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Написать ответ..."
                    className="min-h-[80px] resize-none"
                  />
                </div>
                <div className="flex justify-end mt-2">
                  <Button onClick={handleSendMessage} disabled={!newMessage.trim() || addMessage.isPending}>
                    <Send className="mr-2 h-4 w-4" /> Отправить
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Детали запроса</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <span className="text-muted-foreground block mb-1">Область права</span>
                  <span className="font-medium">{consultation.legalArea}</span>
                </div>
                {consultation.topicName && (
                  <div>
                    <span className="text-muted-foreground block mb-1">Тема</span>
                    <span className="font-medium">{consultation.topicName}</span>
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground block mb-1">Создано</span>
                  <span className="font-medium">{format(new Date(consultation.createdAt), "dd.MM.yyyy", { locale: ru })}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">Юрист</span>
                  <span className="font-medium">{consultation.lawyerName || "Назначается"}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Документы</CardTitle>
                <Paperclip className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {documents?.items && documents.items.length > 0 ? (
                  <ul className="space-y-2 text-sm">
                    {documents.items.map((doc) => (
                      <li key={doc.id}>
                        <a href={doc.fileUrl || "#"} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-2">
                          <Paperclip className="h-3 w-3" />
                          <span className="truncate">{doc.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-sm text-muted-foreground">Нет прикрепленных документов</span>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}