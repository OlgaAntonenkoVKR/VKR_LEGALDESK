import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useListEvents, getListEventsQueryKey, useCreateEvent, useListClients, useListEmployees } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const formSchema = z.object({
  title: z.string().min(2, "Название обязательно"),
  description: z.string().optional(),
  startTime: z.string(), // datetime-local input returns a string
  endTime: z.string(),
  clientId: z.string().optional(),
  lawyerId: z.string().optional(),
});

export default function ManagerCalendar() {
  const { data: events, isLoading } = useListEvents();
  const { data: clients } = useListClients();
  const { data: employees } = useListEmployees();
  
  const createEvent = useCreateEvent();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      startTime: "",
      endTime: "",
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    createEvent.mutate(
      { data: {
        ...values,
        startTime: new Date(values.startTime).toISOString(),
        endTime: new Date(values.endTime).toISOString()
      } as any },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
          toast({ title: "Событие добавлено" });
          setOpen(false);
          form.reset();
        },
        onError: () => {
          toast({ title: "Ошибка", variant: "destructive" });
        },
      }
    );
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Календарь</h1>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="btn-add-event">
                <Plus className="mr-2 h-4 w-4" /> Создать событие
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Новое событие</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Название</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Описание</FormLabel>
                        <FormControl>
                          <Textarea {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="startTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Начало</FormLabel>
                          <FormControl>
                            <Input type="datetime-local" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="endTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Конец</FormLabel>
                          <FormControl>
                            <Input type="datetime-local" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="clientId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Клиент</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Без клиента" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">Без клиента</SelectItem>
                            {clients?.items?.map((c) => (
                              <SelectItem key={c.id} value={c.id}>{c.companyName}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lawyerId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Участник (Юрист)</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Без участника" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">Без участника</SelectItem>
                            {employees?.map((emp) => (
                              <SelectItem key={emp.id} value={emp.id}>{emp.fullName}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button type="submit" className="w-full" disabled={createEvent.isPending}>
                    {createEvent.isPending ? "Сохранение..." : "Сохранить"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-4">
          {isLoading ? (
            Array(3).fill(0).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4 flex gap-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </CardContent>
              </Card>
            ))
          ) : events?.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground bg-muted/20 rounded-lg">
              Событий не запланировано
            </div>
          ) : (
            events?.filter(event => event.startTime && !isNaN(new Date(event.startTime).getTime())).map((event) => (
              <Card key={event.id}>
                <CardContent className="p-4 flex flex-col md:flex-row md:items-center gap-4 justify-between">
                  <div className="flex flex-col">
                    <span className="font-bold text-lg text-primary">{format(new Date(event.startTime), "HH:mm")}</span>
                    <span className="text-xs text-muted-foreground">{format(new Date(event.startTime), "dd MMM, EEE", { locale: ru })}</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-lg leading-none mb-1">{event.title}</h3>
                    {event.description && <p className="text-sm text-muted-foreground">{event.description}</p>}
                    <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                      {event.clientName && <span>Клиент: {event.clientName}</span>}
                      {event.lawyerName && <span>Юрист: {event.lawyerName}</span>}
                    </div>
                  </div>
                  {event.endTime && !isNaN(new Date(event.endTime).getTime()) && (
                    <div className="text-sm border rounded px-3 py-1 bg-muted/30">
                      До {format(new Date(event.endTime), "HH:mm")}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}