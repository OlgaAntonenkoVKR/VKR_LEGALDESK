import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useCreateConsultation, useListTopics, getListConsultationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Scale, Building2, Calculator, Users, Briefcase } from "lucide-react";
import { Input } from "@/components/ui/input";
import { LegalArea } from "@workspace/api-client-react";

const formSchema = z.object({
  legalArea: z.enum(["civil", "corporate", "tax", "labor", "other"]),
  topicId: z.string().optional(),
  title: z.string().min(2, "Укажите краткую тему запроса"),
  initialMessage: z.string().min(10, "Опишите вашу проблему подробнее (минимум 10 символов)"),
});

const legalAreas = [
  { id: "corporate", label: "Корпоративное право", icon: Building2 },
  { id: "tax", label: "Налоговое право", icon: Calculator },
  { id: "labor", label: "Трудовое право", icon: Briefcase },
  { id: "civil", label: "Гражданское право", icon: Scale },
  { id: "other", label: "Другое", icon: Users },
];

export default function ClientNewConsultation() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createConsultation = useCreateConsultation();
  const { data: topics } = useListTopics();

  const [step, setStep] = useState(1);
  const [selectedArea, setSelectedArea] = useState<string>("");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      legalArea: "other",
      topicId: "",
      title: "",
      initialMessage: "",
    },
  });

  const handleSelectArea = (areaId: string) => {
    setSelectedArea(areaId);
    form.setValue("legalArea", areaId as any);
    setStep(2);
  };

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    createConsultation.mutate({ data: { ...values, clientId: "" } as any }, {
      onSuccess: (data) => {
        toast({ title: "Запрос успешно отправлен" });
        queryClient.invalidateQueries({ queryKey: getListConsultationsQueryKey() });
        setLocation(`/client/consultations/${data.id}`);
      },
      onError: () => {
        toast({ title: "Ошибка при отправке", variant: "destructive" });
      }
    });
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-4">
          <Link href="/client/consultations">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">Новая консультация</h1>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-xl font-medium">Выберите область права</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {legalAreas.map((area) => {
                const Icon = area.icon;
                return (
                  <Card 
                    key={area.id} 
                    className="cursor-pointer hover:border-primary transition-colors"
                    onClick={() => handleSelectArea(area.id)}
                  >
                    <CardContent className="p-6 flex items-center gap-4">
                      <div className="bg-primary/10 p-3 rounded-full">
                        <Icon className="h-6 w-6 text-primary" />
                      </div>
                      <span className="font-medium text-lg">{area.label}</span>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Детали запроса</CardTitle>
              <CardDescription>
                Область: {legalAreas.find(a => a.id === selectedArea)?.label}
                <Button variant="link" className="ml-2 h-auto p-0" onClick={() => setStep(1)}>Изменить</Button>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Тема запроса *</FormLabel>
                        <FormControl>
                          <Input placeholder="Например: Проверка договора аренды" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {topics && topics.length > 0 && (
                    <FormField
                      control={form.control}
                      name="topicId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Стандартная тема (опционально)</FormLabel>
                          <FormControl>
                            <select 
                              className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                              value={field.value}
                              onChange={field.onChange}
                            >
                              <option value="">-- Выберите стандартную тему --</option>
                              {topics.map(t => (
                                <option key={t.id} value={t.id}>{t.name}</option>
                              ))}
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="initialMessage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Описание ситуации *</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Опишите суть вопроса и что требуется от юриста..." 
                            className="min-h-[150px]"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end pt-4">
                    <Button type="submit" disabled={createConsultation.isPending}>
                      {createConsultation.isPending ? "Отправка..." : "Отправить запрос"}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}