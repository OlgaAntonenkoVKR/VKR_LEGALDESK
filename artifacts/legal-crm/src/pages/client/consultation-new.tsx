import { useState, useRef } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useCreateConsultation, getListConsultationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Scale, Building2, Calculator, Users, Briefcase, ChevronRight, Paperclip, X, Loader2, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const LEGAL_AREAS = [
  { id: "labor",     label: "Трудовое право",        icon: Briefcase },
  { id: "corporate", label: "Корпоративное право",    icon: Building2 },
  { id: "tax",       label: "Налоговое право",        icon: Calculator },
  { id: "civil",     label: "Гражданское право",      icon: Scale },
  { id: "other",     label: "Другое",                 icon: Users },
] as const;

type LegalAreaId = "labor" | "corporate" | "tax" | "civil" | "other";

const TOPICS: Record<LegalAreaId, string[]> = {
  labor: [
    "Заключение трудового договора",
    "Перевод",
    "Увольнение",
    "Кадровые документы",
    "ЛНА",
    "Трудовые споры",
    "Проверки гос. органов",
    "Иное",
  ],
  corporate: [
    "Собрание участников",
    "Протокол СД/ОСУ",
    "Продажа акций",
    "Устав",
    "Иное",
  ],
  tax: [
    "НДС",
    "Налоговые проверки",
    "ИТ льготы",
    "Налогооблагаемая база",
    "Иное",
  ],
  civil: [
    "Договор оказания услуг",
    "Договор поставки",
    "Агентский договор",
    "Возмещение убытков",
    "Судебный спор с контрагентом",
    "Иное",
  ],
  other: ["Иное"],
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export default function ClientNewConsultation() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createConsultation = useCreateConsultation();

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedArea, setSelectedArea] = useState<LegalAreaId | "">("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");
  const [initialMessage, setInitialMessage] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [pendingFile, setPendingFile] = useState<{ file: File; name: string; size: number } | null>(null);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const areaTopics = selectedArea ? TOPICS[selectedArea] : [];
  const topicIsOther = selectedTopic === "Иное";
  const finalTitle = topicIsOther ? customTopic.trim() : selectedTopic;

  const isSubmitting = createConsultation.isPending || uploading;

  const canSubmit =
    selectedArea &&
    finalTitle.length >= 2 &&
    initialMessage.trim().length >= 10 &&
    !isSubmitting;

  function handleSelectArea(id: LegalAreaId) {
    setSelectedArea(id);
    setSelectedTopic("");
    setCustomTopic("");
    setStep(2);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile({ file, name: file.name, size: file.size });
    e.target.value = "";
  }

  function handleRemoveFile() {
    setPendingFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");

    if (!selectedArea) return;
    if (!finalTitle) {
      setSubmitError("Укажите тему запроса");
      return;
    }
    if (initialMessage.trim().length < 10) {
      setSubmitError("Опишите ситуацию подробнее (минимум 10 символов)");
      return;
    }

    createConsultation.mutate(
      {
        data: {
          clientId: "",
          legalArea: selectedArea as any,
          title: finalTitle,
          initialMessage: initialMessage.trim(),
        } as any,
      },
      {
        onSuccess: async (data) => {
          queryClient.invalidateQueries({ queryKey: getListConsultationsQueryKey() });

          if (pendingFile) {
            setUploading(true);
            try {
              const fd = new FormData();
              fd.append("file", pendingFile.file);
              const uploadRes = await fetch("/api/upload", {
                method: "POST",
                body: fd,
                credentials: "include",
              });
              if (!uploadRes.ok) throw new Error("upload failed");
              const { fileUrl, fileName, fileSize } = await uploadRes.json();

              await fetch(`/api/consultations/${data.id}/messages`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ fileUrl, fileName, fileSize }),
              });
            } catch {
              toast({ title: "Запрос отправлен, но файл не прикреплён", variant: "destructive" });
            } finally {
              setUploading(false);
            }
          }

          toast({ title: "Запрос успешно отправлен" });
          setLocation(`/client/consultations/${data.id}`);
        },
        onError: () => {
          toast({ title: "Ошибка при отправке", variant: "destructive" });
        },
      }
    );
  }

  const selectedAreaInfo = LEGAL_AREAS.find((a) => a.id === selectedArea);

  return (
    <AppLayout>
      <div className="flex flex-col gap-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4">
          {step === 2 ? (
            <Button variant="outline" size="icon" onClick={() => { setStep(1); setSelectedTopic(""); setCustomTopic(""); }}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          ) : (
            <Link href="/client/consultations">
              <Button variant="outline" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Новый запрос</h1>
            {step === 2 && selectedAreaInfo && (
              <p className="text-sm text-muted-foreground mt-0.5">
                {selectedAreaInfo.label}
              </p>
            )}
          </div>
        </div>

        {/* STEP 1 — Select legal area */}
        {step === 1 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Выберите область права</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LEGAL_AREAS.map((area) => {
                const Icon = area.icon;
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => handleSelectArea(area.id)}
                    className="flex items-center gap-4 rounded-xl border bg-card p-5 text-left hover:border-primary hover:bg-primary/5 transition-all group"
                  >
                    <div className="bg-primary/10 p-3 rounded-full group-hover:bg-primary/20 transition-colors shrink-0">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <span className="font-medium">{area.label}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground ml-auto shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2 — Topic + message + file */}
        {step === 2 && selectedArea && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Topic select */}
            <div className="space-y-2">
              <Label>Тема запроса *</Label>
              <div className="grid grid-cols-1 gap-2">
                {areaTopics.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => { setSelectedTopic(topic); if (topic !== "Иное") setCustomTopic(""); }}
                    className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-left text-sm transition-all ${
                      selectedTopic === topic
                        ? "border-primary bg-primary/5 font-medium text-primary"
                        : "bg-card hover:border-primary/50 hover:bg-muted/40"
                    }`}
                  >
                    <span className={`h-4 w-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                      selectedTopic === topic ? "border-primary" : "border-muted-foreground/40"
                    }`}>
                      {selectedTopic === topic && <span className="h-2 w-2 rounded-full bg-primary block" />}
                    </span>
                    {topic}
                  </button>
                ))}
              </div>

              {topicIsOther && (
                <Input
                  placeholder="Введите вашу тему..."
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  className="mt-2"
                  autoFocus
                />
              )}
            </div>

            {/* Message */}
            <div className="space-y-2">
              <Label>Описание ситуации *</Label>
              <Textarea
                placeholder="Опишите суть вопроса: что произошло, что требуется от юриста, какие документы есть..."
                className="min-h-[140px] resize-none"
                value={initialMessage}
                onChange={(e) => setInitialMessage(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Минимум 10 символов</p>
            </div>

            {/* File attachment */}
            <div className="space-y-2">
              <Label>Документ (необязательно)</Label>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileChange}
                accept="*/*"
              />
              {pendingFile ? (
                <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{pendingFile.name}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(pendingFile.size)}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    onClick={handleRemoveFile}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2 w-full sm:w-auto"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-4 w-4" />
                  Прикрепить файл
                </Button>
              )}
            </div>

            {submitError && (
              <p className="text-sm text-destructive">{submitError}</p>
            )}

            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">
                {selectedArea && finalTitle ? (
                  <>Тема: <span className="font-medium text-foreground">{finalTitle}</span></>
                ) : null}
              </p>
              <Button type="submit" disabled={!canSubmit}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {uploading ? "Загрузка файла..." : "Отправка..."}
                  </>
                ) : (
                  "Отправить запрос"
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
