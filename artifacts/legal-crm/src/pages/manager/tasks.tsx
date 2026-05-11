import { useState, useRef, useCallback } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useListClients, useListEmployees } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, FileText, Paperclip, X, Loader2, Send, CalendarDays, User, Building2, AlertCircle, CheckCircle, Clock } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";

interface Task {
  id: string; title: string; description?: string; status: string; priority: string;
  dueDate?: string; clientId?: string; clientName?: string;
  assignedToId?: string; assignedToName?: string; createdAt: string;
}
interface TaskComment {
  id: string; authorName?: string; content?: string;
  fileUrl?: string; fileName?: string; fileSize?: number; createdAt: string;
}

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  todo:        { label: "К выполнению",  cls: "bg-gray-100 text-gray-700 border-gray-300 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600" },
  in_progress: { label: "В работе",      cls: "bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-900/40 dark:text-blue-400 dark:border-blue-700" },
  review:      { label: "На проверке",   cls: "bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/40 dark:text-amber-400 dark:border-amber-700" },
  revision:    { label: "На доработку",  cls: "bg-red-100 text-red-700 border-red-300 dark:bg-red-900/40 dark:text-red-400 dark:border-red-700" },
  done:        { label: "Принято",       cls: "bg-green-100 text-green-700 border-green-300 dark:bg-green-900/40 dark:text-green-400 dark:border-green-700" },
  cancelled:   { label: "Отменено",      cls: "bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-500 dark:border-gray-700" },
};
const PRIORITY_CFG: Record<string, { label: string; icon: any; cls: string }> = {
  low:    { label: "Низкий",   icon: CheckCircle,  cls: "text-muted-foreground" },
  medium: { label: "Средний",  icon: Clock,        cls: "text-blue-500" },
  high:   { label: "Высокий",  icon: AlertCircle,  cls: "text-orange-500" },
  urgent: { label: "Срочный",  icon: AlertCircle,  cls: "text-destructive" },
};

function formatFileSize(b: number) {
  if (b < 1024) return `${b} Б`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} КБ`;
  return `${(b / 1024 / 1024).toFixed(1)} МБ`;
}

function TaskDetailDialog({ task, onClose, onUpdate }: { task: Task; onClose: () => void; onUpdate: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState("");
  const [pendingFile, setPendingFile] = useState<{ file: File; name: string; size: number } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: comments = [], refetch: refetchComments } = useQuery<TaskComment[]>({
    queryKey: ["task-comments", task.id],
    queryFn: () => fetch(`/api/tasks/${task.id}/comments`, { credentials: "include" }).then(r => r.json()),
    refetchInterval: 10000,
  });

  const addComment = useMutation({
    mutationFn: (body: object) => fetch(`/api/tasks/${task.id}/comments`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify(body),
    }).then(r => r.json()),
    onSuccess: () => { refetchComments(); setCommentText(""); setPendingFile(null); },
    onError: () => toast({ title: "Ошибка при отправке", variant: "destructive" }),
  });

  const approveMutation = useMutation({
    mutationFn: () => fetch(`/api/tasks/${task.id}/approve`, { method: "POST", credentials: "include" }).then(r => r.json()),
    onSuccess: () => { toast({ title: "Задача принята" }); onUpdate(); onClose(); },
  });
  const revisionMutation = useMutation({
    mutationFn: () => fetch(`/api/tasks/${task.id}/revision`, { method: "POST", credentials: "include" }).then(r => r.json()),
    onSuccess: () => { toast({ title: "Задача отправлена на доработку" }); onUpdate(); },
  });

  async function handleSend() {
    if (!commentText.trim() && !pendingFile) return;
    setUploading(true);
    try {
      let fileInfo: { fileUrl?: string; fileName?: string; fileSize?: number } = {};
      if (pendingFile) {
        const fd = new FormData(); fd.append("file", pendingFile.file);
        const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
        if (!res.ok) throw new Error("upload failed");
        fileInfo = await res.json();
      }
      await addComment.mutateAsync({ content: commentText.trim() || null, ...fileInfo });
    } finally { setUploading(false); }
  }

  const scfg = STATUS_CFG[task.status] ?? STATUS_CFG.todo;
  const pcfg = PRIORITY_CFG[task.priority] ?? PRIORITY_CFG.medium;
  const PIcon = pcfg.icon;
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done" && task.status !== "cancelled";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-3 border-b">
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-lg font-semibold leading-snug">{task.title}</DialogTitle>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className={`text-xs font-medium px-2 py-0.5 rounded border ${scfg.cls}`}>{scfg.label}</span>
                <span className={`text-xs flex items-center gap-1 ${pcfg.cls}`}><PIcon className="h-3 w-3" />{pcfg.label}</span>
                {task.dueDate && (
                  <span className={`text-xs flex items-center gap-1 ${isOverdue ? "text-red-600 font-medium" : "text-muted-foreground"}`}>
                    <CalendarDays className="h-3 w-3" />
                    {isOverdue ? "Просрочено: " : "Срок: "}{format(new Date(task.dueDate), "d MMM yyyy", { locale: ru })}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
                {task.clientName && <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{task.clientName}</span>}
                {task.assignedToName && <span className="flex items-center gap-1"><User className="h-3 w-3" />{task.assignedToName}</span>}
              </div>
            </div>
          </div>
          {task.description && <p className="text-sm text-muted-foreground mt-3 whitespace-pre-wrap">{task.description}</p>}
        </DialogHeader>

        {/* Comments */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 min-h-0">
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">Комментариев пока нет</p>
          ) : (
            comments.map(c => (
              <div key={c.id} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">{c.authorName || "Неизвестно"}</span>
                  <span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(c.createdAt), { addSuffix: true, locale: ru })}</span>
                </div>
                {c.content && <p className="text-sm bg-muted/40 rounded-lg px-3 py-2 whitespace-pre-wrap">{c.content}</p>}
                {c.fileUrl && (
                  <a href={c.fileUrl} target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 text-sm bg-muted/40 rounded-lg px-3 py-2 hover:bg-muted/70 transition-colors w-fit max-w-xs">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{c.fileName || "Файл"}</p>
                      {c.fileSize && <p className="text-xs text-muted-foreground">{formatFileSize(c.fileSize)}</p>}
                    </div>
                  </a>
                )}
              </div>
            ))
          )}
        </div>

        {/* Add comment */}
        <div className="px-6 pb-4 pt-2 border-t space-y-2">
          {pendingFile && (
            <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2">
              <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm flex-1 truncate">{pendingFile.name}</span>
              <span className="text-xs text-muted-foreground">{formatFileSize(pendingFile.size)}</span>
              <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => setPendingFile(null)}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
          <div className="flex gap-2">
            <Textarea
              placeholder="Написать комментарий..."
              className="min-h-[60px] resize-none flex-1 text-sm"
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleSend(); }}
            />
            <div className="flex flex-col gap-2">
              <input ref={fileInputRef} type="file" className="hidden" onChange={e => {
                const f = e.target.files?.[0];
                if (f) setPendingFile({ file: f, name: f.name, size: f.size });
                e.target.value = "";
              }} />
              <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => fileInputRef.current?.click()}>
                <Paperclip className="h-4 w-4" />
              </Button>
              <Button size="icon" className="h-9 w-9" disabled={(!commentText.trim() && !pendingFile) || uploading || addComment.isPending}
                onClick={handleSend}>
                {uploading || addComment.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Action buttons for review status */}
        {task.status === "review" && (
          <DialogFooter className="px-6 pb-6 pt-0 border-t gap-2">
            <p className="text-sm text-amber-700 dark:text-amber-400 flex-1">Юрист отметил задачу как выполненную</p>
            <Button variant="outline" className="text-red-600 border-red-300 hover:bg-red-50"
              disabled={revisionMutation.isPending} onClick={() => revisionMutation.mutate()}>
              {revisionMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              На доработку
            </Button>
            <Button className="bg-green-600 hover:bg-green-700"
              disabled={approveMutation.isPending} onClick={() => approveMutation.mutate()}>
              {approveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Принять
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function ManagerTasks() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [detailTask, setDetailTask] = useState<Task | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newClientId, setNewClientId] = useState("none");
  const [newAssignee, setNewAssignee] = useState("none");
  const [newPriority, setNewPriority] = useState("medium");
  const [newDueDate, setNewDueDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: clientsData } = useListClients();
  const { data: employees } = useListEmployees();

  const { data, isLoading, refetch } = useQuery<{ items: Task[] }>({
    queryKey: ["manager-tasks", statusFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (statusFilter !== "all") p.set("status", statusFilter);
      return fetch(`/api/tasks?${p}`, { credentials: "include" }).then(r => r.json());
    },
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => fetch("/api/tasks", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify(body),
    }).then(r => r.json()),
    onSuccess: () => {
      toast({ title: "Задача создана" });
      queryClient.invalidateQueries({ queryKey: ["manager-tasks"] });
      setCreateOpen(false);
      setNewTitle(""); setNewDesc(""); setNewClientId("none"); setNewAssignee("none"); setNewPriority("medium"); setNewDueDate("");
    },
    onError: () => toast({ title: "Ошибка при создании", variant: "destructive" }),
  });

  const tasks = data?.items ?? [];
  const reviewCount = tasks.filter(t => t.status === "review").length;

  const handleCreate = () => {
    if (!newTitle.trim()) { toast({ title: "Укажите название задачи", variant: "destructive" }); return; }
    createMutation.mutate({
      title: newTitle.trim(), description: newDesc.trim() || undefined,
      clientId: newClientId !== "none" ? newClientId : undefined,
      assignedToId: newAssignee !== "none" ? newAssignee : undefined,
      priority: newPriority, dueDate: newDueDate || undefined,
    });
  };

  const statusFilters = [
    { v: "all", l: "Все" }, { v: "todo", l: "К выполнению" }, { v: "in_progress", l: "В работе" },
    { v: "review", l: "На проверке" }, { v: "revision", l: "На доработку" }, { v: "done", l: "Принято" },
  ];

  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Задачи</h1>
            {reviewCount > 0 && (
              <span className="h-6 px-2 rounded-full bg-amber-100 text-amber-700 border border-amber-300 text-xs font-semibold flex items-center">
                {reviewCount} на проверке
              </span>
            )}
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Создать задачу
          </Button>
        </div>

        {/* Status filter */}
        <div className="flex flex-wrap gap-1.5">
          {statusFilters.map(f => (
            <Button key={f.v} variant={statusFilter === f.v ? "default" : "outline"} size="sm" onClick={() => setStatusFilter(f.v)}>
              {f.l}
            </Button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
          </div>
        ) : tasks.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground border-2 border-dashed rounded-xl">
            Задачи не найдены
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {tasks.map(task => {
              const scfg = STATUS_CFG[task.status] ?? STATUS_CFG.todo;
              const pcfg = PRIORITY_CFG[task.priority] ?? PRIORITY_CFG.medium;
              const PIcon = pcfg.icon;
              const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done" && task.status !== "cancelled";
              return (
                <Card key={task.id} className="cursor-pointer hover:shadow-md transition-shadow border hover:border-primary/30"
                  onClick={() => setDetailTask(task)}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium leading-snug line-clamp-2 flex-1">{task.title}</p>
                      <span className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded border ${scfg.cls}`}>{scfg.label}</span>
                    </div>
                    {task.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{task.description}</p>
                    )}
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                      {task.clientName && <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{task.clientName}</span>}
                      {task.assignedToName && <span className="flex items-center gap-1"><User className="h-3 w-3" />{task.assignedToName}</span>}
                      {task.dueDate && (
                        <span className={`flex items-center gap-1 ${isOverdue ? "text-red-600 font-medium" : ""}`}>
                          <CalendarDays className="h-3 w-3" />
                          {isOverdue ? "Просрочено: " : "Срок: "}{format(new Date(task.dueDate), "d MMM yyyy", { locale: ru })}
                        </span>
                      )}
                    </div>
                    <div className={`flex items-center gap-1 text-xs ${pcfg.cls}`}>
                      <PIcon className="h-3 w-3" />{pcfg.label}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Task Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Новая задача</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Название *</Label>
              <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Название задачи" />
            </div>
            <div className="space-y-1.5">
              <Label>Описание</Label>
              <Textarea value={newDesc} onChange={e => setNewDesc(e.target.value)} className="min-h-[80px] resize-none" placeholder="Опишите задачу..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Клиент</Label>
                <Select value={newClientId} onValueChange={setNewClientId}>
                  <SelectTrigger><SelectValue placeholder="Без клиента" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Без клиента</SelectItem>
                    {(clientsData as any)?.items?.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.companyName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Исполнитель</Label>
                <Select value={newAssignee} onValueChange={setNewAssignee}>
                  <SelectTrigger><SelectValue placeholder="Без исполнителя" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Без исполнителя</SelectItem>
                    {employees?.filter(e => e.userId).map(e => (
                      <SelectItem key={e.userId!} value={e.userId!}>{e.fullName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Приоритет</Label>
                <Select value={newPriority} onValueChange={setNewPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Низкий</SelectItem>
                    <SelectItem value="medium">Средний</SelectItem>
                    <SelectItem value="high">Высокий</SelectItem>
                    <SelectItem value="urgent">Срочный</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Срок исполнения</Label>
                <Input type="date" value={newDueDate} onChange={e => setNewDueDate(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Отмена</Button>
            <Button disabled={createMutation.isPending} onClick={handleCreate}>
              {createMutation.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Создание...</> : "Создать задачу"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Task Detail Dialog */}
      {detailTask && (
        <TaskDetailDialog
          task={detailTask}
          onClose={() => setDetailTask(null)}
          onUpdate={() => { queryClient.invalidateQueries({ queryKey: ["manager-tasks"] }); setDetailTask(null); }}
        />
      )}
    </AppLayout>
  );
}
