import { AppLayout } from "@/components/layout/AppLayout";
import { useListEvents } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function LawyerCalendar() {
  const { user } = useAuth();
  const { data: events, isLoading } = useListEvents({ assignedTo: user?.id });

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Мой календарь</h1>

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
          ) : !events?.length ? (
            <div className="text-muted-foreground text-center py-12">Нет запланированных событий</div>
          ) : (
            events.map((event: any) => (
              <Card key={event.id}>
                <CardContent className="p-4">
                  <div className="font-medium">{event.title}</div>
                  {event.description && <div className="text-sm text-muted-foreground mt-1">{event.description}</div>}
                  <div className="text-xs text-muted-foreground mt-2">
                    {event.startAt && format(new Date(event.startAt), "d MMMM yyyy, HH:mm", { locale: ru })}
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
