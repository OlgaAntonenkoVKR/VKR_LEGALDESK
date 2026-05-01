import { AppLayout } from "@/components/layout/AppLayout";
import { useListEvents } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useUser } from "@clerk/react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function LawyerCalendar() {
  const { user } = useUser();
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
          ) : events?.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground bg-muted/20 rounded-lg">
              У вас нет запланированных событий
            </div>
          ) : (
            events?.map((event) => (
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
                    </div>
                  </div>
                  <div className="text-sm border rounded px-3 py-1 bg-muted/30 whitespace-nowrap">
                    До {format(new Date(event.endTime), "HH:mm")}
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