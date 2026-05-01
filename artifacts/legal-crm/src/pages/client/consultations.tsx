import { useListConsultations } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";

export default function ClientConsultations() {
  const { data: consultations, isLoading } = useListConsultations({});

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Консультации</h1>
          <Link href="/client/consultations/new">
            <Button data-testid="btn-new-consultation">
              <Plus className="mr-2 h-4 w-4" /> Новый запрос
            </Button>
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {isLoading ? (
            Array(3).fill(0).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-3/4" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-full mb-2" />
                </CardContent>
              </Card>
            ))
          ) : consultations?.items.length === 0 ? (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              Нет активных консультаций
            </div>
          ) : (
            consultations?.items.map((cons) => (
              <Link key={cons.id} href={`/client/consultations/${cons.id}`}>
                <Card className="hover:bg-muted/50 transition-colors cursor-pointer" data-testid={`card-consultation-${cons.id}`}>
                  <CardHeader className="pb-2 flex flex-row items-start justify-between space-y-0">
                    <CardTitle className="text-lg font-medium leading-tight">{cons.title}</CardTitle>
                    <Badge variant={cons.status === "open" ? "default" : "secondary"}>
                      {cons.status === "open" ? "Открыто" : "В работе"}
                    </Badge>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm text-muted-foreground mt-2">
                      {cons.topicName || cons.legalArea}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
