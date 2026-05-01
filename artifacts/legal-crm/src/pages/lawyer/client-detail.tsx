import { useParams, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetClient, getGetClientQueryKey, useGetClientSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft } from "lucide-react";

export default function LawyerClientDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: client, isLoading: clientLoading } = useGetClient(id || "", { query: { enabled: !!id, queryKey: getGetClientQueryKey(id || "") } });
  const { data: summary, isLoading: summaryLoading } = useGetClientSummary(id || "");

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

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Link href="/lawyer/clients">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{client.companyName}</h1>
        </div>

        <Tabs defaultValue="overview">
          <TabsList className="mb-4">
            <TabsTrigger value="overview">Обзор</TabsTrigger>
            <TabsTrigger value="consultations">Консультации</TabsTrigger>
            <TabsTrigger value="tasks">Задачи</TabsTrigger>
            <TabsTrigger value="documents">Документы</TabsTrigger>
          </TabsList>
          
          <TabsContent value="overview">
            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Детали</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-muted-foreground">Контактное лицо</span>
                    <span className="font-medium">{client.contactPerson || "-"}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-medium">{client.email || "-"}</span>
                  </div>
                  <div className="flex justify-between pb-2">
                    <span className="text-muted-foreground">Телефон</span>
                    <span className="font-medium">{client.phone || "-"}</span>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Сводка</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {summaryLoading ? <Skeleton className="h-20 w-full" /> : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Задач в работе:</span>
                        <span className="font-bold">{summary?.activeTasksCount || 0}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Открытых консультаций:</span>
                        <span className="font-bold">{summary?.openConsultationsCount || 0}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="consultations">
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Список консультаций клиента (в разработке)
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tasks">
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Список задач клиента (в разработке)
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents">
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Список документов клиента (в разработке)
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}