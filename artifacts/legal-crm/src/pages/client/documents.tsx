import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Download, ExternalLink } from "lucide-react";
import { Link } from "wouter";

interface DocItem {
  id: string;
  clientId: string;
  consultationId: string | null;
  title: string;
  type: string;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  uploadedByName: string | null;
  createdAt: string;
}

function formatFileSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

function DocList({ docs, loading, emptyText }: { docs: DocItem[]; loading: boolean; emptyText: string }) {
  if (loading) {
    return (
      <div className="flex flex-col gap-2">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
      </div>
    );
  }
  if (!docs.length) {
    return (
      <div className="flex flex-col items-center py-12 text-center text-muted-foreground gap-2">
        <FileText className="h-8 w-8 opacity-20" />
        <p className="text-sm">{emptyText}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {docs.map(doc => (
        <div
          key={doc.id}
          className="flex items-center gap-3 p-3.5 border rounded-xl bg-card hover:bg-muted/30 transition-colors"
        >
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <FileText className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{doc.title || doc.fileName || "Документ"}</p>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 flex-wrap">
              {doc.uploadedByName && <><span>{doc.uploadedByName}</span><span>·</span></>}
              <span>{new Date(doc.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" })}</span>
              {doc.fileSize && <><span>·</span><span>{formatFileSize(doc.fileSize)}</span></>}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {doc.consultationId && (
              <Link href={`/client/consultations/${doc.consultationId}`}>
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
                  <ExternalLink className="h-3.5 w-3.5" />
                  К консультации
                </Button>
              </Link>
            )}
            {doc.fileUrl && (
              <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
                  <Download className="h-3.5 w-3.5" />
                  Скачать
                </Button>
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ClientDocuments() {
  const { data: lawyerDocs = [], isLoading: lawyerLoading } = useQuery<DocItem[]>({
    queryKey: ["client-docs-outgoing"],
    queryFn: () =>
      fetch("/api/documents?type=outgoing", { credentials: "include" })
        .then(r => r.json())
        .then(d => Array.isArray(d) ? d : []),
  });

  const { data: clientDocs = [], isLoading: clientLoading } = useQuery<DocItem[]>({
    queryKey: ["client-docs-incoming"],
    queryFn: () =>
      fetch("/api/documents?type=incoming", { credentials: "include" })
        .then(r => r.json())
        .then(d => Array.isArray(d) ? d : []),
  });

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold tracking-tight">Документы</h1>

        <Tabs defaultValue="from-lawyer">
          <TabsList>
            <TabsTrigger value="from-lawyer" className="gap-2">
              Документы от юристов
              {lawyerDocs.length > 0 && (
                <Badge variant="secondary" className="text-xs">{lawyerDocs.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="from-client" className="gap-2">
              Мои документы
              {clientDocs.length > 0 && (
                <Badge variant="secondary" className="text-xs">{clientDocs.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="from-lawyer" className="mt-4">
            <Card>
              <CardContent className="p-4">
                <DocList
                  docs={lawyerDocs}
                  loading={lawyerLoading}
                  emptyText="Юристы ещё не прикрепляли файлов к консультациям"
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="from-client" className="mt-4">
            <Card>
              <CardContent className="p-4">
                <DocList
                  docs={clientDocs}
                  loading={clientLoading}
                  emptyText="Вы ещё не прикрепляли файлов к консультациям"
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
