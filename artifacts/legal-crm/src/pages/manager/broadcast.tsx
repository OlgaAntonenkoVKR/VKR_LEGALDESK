import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useListClients } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Send } from "lucide-react";

export default function ManagerBroadcast() {
  const { data: clients, isLoading } = useListClients();
  const { toast } = useToast();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);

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
      const response = await fetch("/api/notifications/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          message,
          clientIds: selectedClients
        })
      });

      if (!response.ok) throw new Error("Failed to send");
      
      const result = await response.json();
      toast({ title: "Рассылка отправлена", description: `Успешно: ${result.sentCount}. Ошибок: ${result.errorCount}` });
      setSubject("");
      setMessage("");
      setSelectedClients([]);
    } catch (e) {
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
                  className="min-h-[300px]"
                />
              </div>
              <div className="flex justify-end pt-4">
                <Button onClick={handleSend} disabled={isSending || !subject || !message || selectedClients.length === 0}>
                  <Send className="mr-2 h-4 w-4" />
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
                  checked={clients?.items && clients.items.length > 0 && selectedClients.length === clients.items.length}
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
                        <label htmlFor={`client-${client.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer">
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