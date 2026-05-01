import { AppLayout } from "@/components/layout/AppLayout";
import { useGetBillingHistory, useListDocuments } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function ClientDocuments() {
  // Pass an empty object if no parameters are required
  const { data: billingHistory, isLoading: historyLoading } = useGetBillingHistory({});
  const { data: documents, isLoading: docsLoading } = useListDocuments({ type: "closing" as any });

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Документы</h1>

        <Card>
          <CardHeader>
            <CardTitle>Закрывающие акты</CardTitle>
          </CardHeader>
          <CardContent>
            {docsLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Название</TableHead>
                      <TableHead>Тип</TableHead>
                      <TableHead>Дата создания</TableHead>
                      <TableHead className="text-right">Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!documents?.items || documents.items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">
                          Нет закрывающих документов
                        </TableCell>
                      </TableRow>
                    ) : (
                      documents.items.map((doc) => (
                        <TableRow key={doc.id}>
                          <TableCell className="font-medium flex items-center gap-2">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            {doc.title}
                          </TableCell>
                          <TableCell>Акт выполненных работ</TableCell>
                          <TableCell>{new Date(doc.createdAt).toLocaleDateString("ru-RU")}</TableCell>
                          <TableCell className="text-right">
                            {doc.fileUrl ? (
                              <Button variant="ghost" size="sm" asChild>
                                <a href={doc.fileUrl} target="_blank" rel="noreferrer">
                                  <Download className="h-4 w-4 mr-2" />
                                  Скачать
                                </a>
                              </Button>
                            ) : (
                              <span className="text-muted-foreground text-sm">Нет файла</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>История биллинга по месяцам</CardTitle>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Период</TableHead>
                      <TableHead className="text-right">Часов</TableHead>
                      <TableHead className="text-right">Сумма</TableHead>
                      <TableHead className="text-right">Статус</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!billingHistory || billingHistory.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">
                          Нет истории биллинга
                        </TableCell>
                      </TableRow>
                    ) : (
                      billingHistory.map((period, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">
                            {new Date(period.month + "-01").toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}
                          </TableCell>
                          <TableCell className="text-right">{period.totalHours}</TableCell>
                          <TableCell className="text-right font-medium">{period.totalAmount} ₽</TableCell>
                          <TableCell className="text-right">
                            <Badge variant={period.status === "closed" ? "secondary" : "default"}>
                              {period.status === "closed" ? "Закрыт" : "Открыт"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}