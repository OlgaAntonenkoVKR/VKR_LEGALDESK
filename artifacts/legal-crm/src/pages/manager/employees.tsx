import { useListEmployees } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function ManagerEmployees() {
  const { data: employees, isLoading } = useListEmployees();

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Сотрудники</h1>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {isLoading ? (
            Array(3).fill(0).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-3/4" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-1/2 mb-2" />
                  <Skeleton className="h-4 w-full" />
                </CardContent>
              </Card>
            ))
          ) : employees?.length === 0 ? (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              Сотрудники не найдены
            </div>
          ) : (
            employees?.map((employee) => (
              <Card key={employee.id} data-testid={`card-employee-${employee.id}`}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">{employee.fullName}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-1">{employee.email}</p>
                  {employee.phone && <p className="text-sm text-muted-foreground mb-4">{employee.phone}</p>}
                  <div className="flex items-center gap-4 text-sm mt-4">
                    <div>Задач: <span className="font-medium">{employee.activeTasksCount || 0}</span></div>
                    <div>Клиентов: <span className="font-medium">{employee.activeClientsCount || 0}</span></div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
