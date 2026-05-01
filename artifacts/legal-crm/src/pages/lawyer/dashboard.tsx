import { useListTasks, useListEvents, useListClients } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { useUser } from "@clerk/react";

export default function LawyerDashboard() {
  const { user } = useUser();
  const assignedToId = user?.id;

  const { data: tasks, isLoading: tasksLoading } = useListTasks({ assignedTo: assignedToId, status: "in_progress" });
  const { data: events, isLoading: eventsLoading } = useListEvents({ assignedTo: assignedToId });
  const { data: clients, isLoading: clientsLoading } = useListClients({});

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Рабочее пространство</h1>
        
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Мои задачи в работе</CardTitle>
            </CardHeader>
            <CardContent>
              {tasksLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-2xl font-bold">{tasks?.items?.length || 0}</div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">События сегодня</CardTitle>
            </CardHeader>
            <CardContent>
              {eventsLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-2xl font-bold">{events?.length || 0}</div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Мои клиенты</CardTitle>
            </CardHeader>
            <CardContent>
              {clientsLoading ? <Skeleton className="h-8 w-20" /> : (
                <div className="text-2xl font-bold">{clients?.total || 0}</div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Can add tables or lists here for immediate tasks */}
      </div>
    </AppLayout>
  );
}
