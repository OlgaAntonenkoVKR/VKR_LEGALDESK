import { useListTasks, getListTasksQueryKey, useUpdateTask } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Plus, CheckCircle, Clock, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TaskStatus, TaskPriority } from "@workspace/api-zod";
import { useQueryClient } from "@tanstack/react-query";

const statusMap: Record<TaskStatus, { label: string, color: "default" | "secondary" | "destructive" | "outline" }> = {
  todo: { label: "К выполнению", color: "secondary" },
  in_progress: { label: "В работе", color: "default" },
  done: { label: "Готово", color: "outline" },
  cancelled: { label: "Отменено", color: "destructive" },
};

const priorityMap: Record<TaskPriority, { label: string, icon: any, color: string }> = {
  low: { label: "Низкий", icon: CheckCircle, color: "text-muted-foreground" },
  medium: { label: "Средний", icon: Clock, color: "text-blue-500" },
  high: { label: "Высокий", icon: AlertCircle, color: "text-orange-500" },
  urgent: { label: "Срочный", icon: AlertCircle, color: "text-destructive" },
};

export default function ManagerTasks() {
  const { data: tasksData, isLoading } = useListTasks();
  const updateTask = useUpdateTask();
  const queryClient = useQueryClient();

  const handleStatusChange = (taskId: string, newStatus: TaskStatus) => {
    updateTask.mutate({ taskId, data: { status: newStatus } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
      }
    });
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Задачи</h1>
          <Link href="/manager/tasks/new">
            <Button data-testid="btn-new-task">
              <Plus className="mr-2 h-4 w-4" /> Создать задачу
            </Button>
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {isLoading ? (
            Array(6).fill(0).map((_, i) => (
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
          ) : (tasksData as any)?.items?.length === 0 ? (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              Задачи не найдены
            </div>
          ) : (
            (tasksData as any)?.items?.map((task: any) => {
              const PIcon = priorityMap[task.priority].icon;
              return (
                <Card key={task.id} data-testid={`card-task-${task.id}`}>
                  <CardHeader className="pb-2 flex flex-row items-start justify-between space-y-0">
                    <CardTitle className="text-lg font-medium leading-tight">{task.title}</CardTitle>
                    <Badge variant={statusMap[task.status].color}>{statusMap[task.status].label}</Badge>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                      {task.description || "Без описания"}
                    </p>
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-muted-foreground">Юрист: {task.assignedToName || "Не назначен"}</span>
                        <span className="text-xs text-muted-foreground">Клиент: {task.clientName || "Не указан"}</span>
                      </div>
                      <div className={`flex items-center gap-1 ${priorityMap[task.priority].color}`}>
                        <PIcon className="h-4 w-4" />
                        <span className="text-xs font-medium">{priorityMap[task.priority].label}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </AppLayout>
  );
}
