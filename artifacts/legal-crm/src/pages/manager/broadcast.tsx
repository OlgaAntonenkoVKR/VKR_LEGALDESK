import { useState, useRef } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useListClients } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Send, Paperclip, FileText, X } from "lucide-react";

export default function ManagerBroadcast() {
  const { data: clients, isLoading } = useListClients();
  const { toast } = useToast();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleClient = (id: string) => {
    setSelectedClients(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (clients?.items && selectedClients.length === clients.items.length) {
      setSelectedClients([]);
    } else if (clients?.items) {
      setSelectedClients(clients.items.map(c => c.id));
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setAttachment(file);
    e.target.value = "";
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
    return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
  };

  const handleSend = async () => {
    if (!subject || !message) {
      toast({ title: "Заполните тему и текст сообщения", variant: "destructive" });
      return;
    }
    if (selectedClients.length === 0) {
      toast({ title: "Выберите хотя бы одного клиента", variant: "destructive" });
      return;
    }

    setIsSending(true);
    try {
      const form = new FormData();
      form.append("subject", subject);
      form.append("message", message);
      form.append("clientIds", JSON.stringify(selectedClients));
      if (attachment) form.append("attachment", attachment);

      const response = await fetch("/api/notifications/broadcast", {
        method: "POST",
        credentials: "include",
        body: form,
      });

      if (!response.ok) throw new Error("Failed to send");

      const result = await response.json();
      toast({
        title: "Рассылка отправлена",
        description: `Успешно: ${result.sent}. Ошибок: ${result.failed}`,
      });
      setSubject("");
      setMessage("");
      setSelectedClients([]);
      setAttachment(null);
    } catch {
      toast({ title: "Ошибка при отправке", variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Email Рассылка</h1>

        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Создать сообщение</CardTitle>
              <CardDescription>Это сообщение будет отправлено на email выбранных клиентов</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Тема письма</label>
                <Input
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Важное обновление в законодательстве"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Текст сообщения</label>
                <Textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder="Здравствуйте! Хотим сообщить вам о..."
                  className="min-h-[240px]"
                />
              </div>

              {/* File attachment */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Вложение (опционально)</label>
                {attachment ? (
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="flex-1 text-sm truncate">{attachment.name}</span>
                    <span className="text-xs text-muted-foreground">{formatFileSize(attachment.size)}</span>
                    <button onClick={() => setAttachment(null)} className="text-muted-foreground hover:text-foreground">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <Button variant="outline" size="sm" className="gap-1.5"
                    onClick={() => fileInputRef.current?.click()}>
                    <Paperclip className="h-4 w-4" />
                    Прикрепить файл
                  </Button>
                )}
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={handleSend}
                  disabled={isSending || !subject || !message || selectedClients.length === 0}
                  className="gap-2"
                >
                  <Send className="h-4 w-4" />
                  {isSending ? "Отправка..." : `Отправить (${selectedClients.length})`}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Получатели</CardTitle>
              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="select-all"
                  checked={!!(clients?.items && clients.items.length > 0 && selectedClients.length === clients.items.length)}
                  onCheckedChange={toggleAll}
                />
                <label htmlFor="select-all" className="text-sm font-medium cursor-pointer">
                  Выбрать всех
                </label>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-6 bg-muted animate-pulse rounded" />)}
                </div>
              ) : (
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                  {clients?.items.map(client => (
                    <div key={client.id} className="flex items-start space-x-2">
                      <Checkbox
                        id={`client-${client.id}`}
                        checked={selectedClients.includes(client.id)}
                        onCheckedChange={() => toggleClient(client.id)}
                      />
                      <div className="grid gap-1.5 leading-none">
                        <label htmlFor={`client-${client.id}`}
                          className="text-sm font-medium leading-none cursor-pointer">
                          {client.companyName}
                        </label>
                        <p className="text-xs text-muted-foreground">{client.email || "Нет email"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
