import { AppLayout } from "@/components/layout/AppLayout";
import { useGetCurrentBilling, useListBillingEntries, useGetBillingHistory } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function ClientBilling() {
  const { data: currentBilling, isLoading: currentLoading } = useGetCurrentBilling({});
  const { data: billingEntries, isLoading: entriesLoading } = useListBillingEntries({});
  const { data: history, isLoading: historyLoading } = useGetBillingHistory({});

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Биллинг</h1>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Сумма за текущий месяц</CardTitle>
            </CardHeader>
            <CardContent>
              {currentLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-2xl font-bold">{currentBilling?.amount || 0} ₽</div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Отработано часов</CardTitle>
            </CardHeader>
            <CardContent>
              {currentLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-2xl font-bold">{currentBilling?.hoursSpent || 0} ч.</div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Текущий месяц: Детализация</CardTitle>
          </CardHeader>
          <CardContent>
            {entriesLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Дата</TableHead>
                      <TableHead>Описание</TableHead>
                      <TableHead className="text-right">Часов</TableHead>
                      <TableHead className="text-right">Сумма</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!billingEntries?.items || billingEntries.items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">
                          Нет записей за текущий месяц
                        </TableCell>
                      </TableRow>
                    ) : (
                      billingEntries.items.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell>{new Date(entry.date).toLocaleDateString("ru-RU")}</TableCell>
                          <TableCell>{entry.description}</TableCell>
                          <TableCell className="text-right">{entry.hours}</TableCell>
                          <TableCell className="text-right font-medium">{entry.amount} ₽</TableCell>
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
            <CardTitle>История по месяцам</CardTitle>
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
                    {!history || history.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">
                          Нет истории биллинга
                        </TableCell>
                      </TableRow>
                    ) : (
                      history.map((period, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">
                            {new Date(period.month + "-01").toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}
                          </TableCell>
                          <TableCell className="text-right">{period.totalHours}</TableCell>
                          <TableCell className="text-right font-medium">{period.totalAmount} ₽</TableCell>
                          <TableCell className="text-right">
                            <Badge variant={period.status === "closed" ? "secondary" : "default"}>
                              {period.status === "closed" ? "Оплачено" : "Ожидает оплаты"}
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