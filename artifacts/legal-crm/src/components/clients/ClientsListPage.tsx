import { useListClients } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { Search, Plus, FileText } from "lucide-react";
import { useState } from "react";
import { useDebounce } from "@/hooks/use-debounce";

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

interface ClientsListPageProps {
  linkPrefix: string;
  showAddButton?: boolean;
  addButtonHref?: string;
  title?: string;
}

export function ClientsListPage({
  linkPrefix,
  showAddButton = false,
  addButtonHref,
  title = "Клиенты",
}: ClientsListPageProps) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 500);
  const { data: clientsData, isLoading } = useListClients({ search: debouncedSearch });

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {showAddButton && addButtonHref && (
            <Link href={addButtonHref}>
              <Button data-testid="btn-new-client">
                <Plus className="mr-2 h-4 w-4" /> Добавить клиента
              </Button>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Поиск клиентов..."
              className="pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="input-search-clients"
            />
          </div>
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
          ) : (clientsData as any)?.items?.length === 0 ? (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              Клиенты не найдены
            </div>
          ) : (
            (clientsData as any)?.items?.map((client: any) => (
              <Link key={client.id} href={`${linkPrefix}/${client.id}`}>
                <Card className="hover:bg-muted/50 transition-colors cursor-pointer" data-testid={`card-client-${client.id}`}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg">{client.companyName}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1.5">
                    <p className="text-sm text-muted-foreground">
                      Юрист: {client.assignedLawyerName || "Не назначен"}
                    </p>
                    {client.contractNumber ? (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                        <span>
                          {client.contractNumber}
                          {client.contractStartDate && (
                            <span className="ml-1 text-xs">от {formatDate(client.contractStartDate)}</span>
                          )}
                        </span>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">Договор не заключён</p>
                    )}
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
