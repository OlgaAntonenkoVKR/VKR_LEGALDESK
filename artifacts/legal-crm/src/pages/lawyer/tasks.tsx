import { AppLayout } from "@/components/layout/AppLayout";
import { useListTasks, getListTasksQueryKey, useUpdateTask } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { TaskStatus, TaskPriority } from "@workspace/api-zod";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle, Clock, AlertCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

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

export default function LawyerTasks() {
  const { user } = useAuth();
  const { data: tasksData, isLoading } = useListTasks({ assignedTo: user?.id });
  const updateTask = useUpdateTask();
  const queryClient = useQueryClient();

  const handleStatusChange = (taskId: string, newStatus: TaskStatus) => {
    updateTask.mutate({ taskId, data: { status: newStatus } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ assignedTo: user?.id }) });
      }
    });
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Мои задачи</h1>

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
          ) : tasksData?.items?.length === 0 ? (
            <div className="col-span-full py-12 text-center text-muted-foreground bg-muted/20 rounded-lg">
              У вас нет назначенных задач
            </div>
          ) : (
            tasksData?.items?.map((task) => {
              const PIcon = priorityMap[task.priority].icon;
              return (
                <Card key={task.id} data-testid={`card-task-${task.id}`}>
                  <CardHeader className="pb-2 flex flex-row items-start justify-between space-y-0">
                    <CardTitle className="text-lg font-medium leading-tight pr-4">{task.title}</CardTitle>
                    <Select value={task.status} onValueChange={(val) => handleStatusChange(task.id, val as TaskStatus)}>
                      <SelectTrigger className="w-[140px] h-8 text-xs shrink-0" data-testid={`select-status-${task.id}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">К выполнению</SelectItem>
                        <SelectItem value="in_progress">В работе</SelectItem>
                        <SelectItem value="done">Готово</SelectItem>
                        <SelectItem value="cancelled">Отменено</SelectItem>
                      </SelectContent>
                    </Select>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-3 min-h-[60px]">
                      {task.description || "Без описания"}
                    </p>
                    <div className="flex items-center justify-between text-sm pt-2 border-t">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-muted-foreground">Клиент: <span className="font-medium text-foreground">{task.clientName || "Не указан"}</span></span>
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