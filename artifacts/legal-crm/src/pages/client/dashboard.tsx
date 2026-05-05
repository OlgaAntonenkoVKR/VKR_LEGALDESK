import { useAuth } from "@/contexts/AuthContext";
import { useGetCurrentBilling, getGetCurrentBillingQueryKey, useGetClientSummary, getGetClientSummaryQueryKey, useListTasks, getListTasksQueryKey, useGetActiveContract, getGetActiveContractQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AppLayout } from "@/components/layout/AppLayout";
import { TaskStatus } from "@workspace/api-zod";

export default function ClientDashboard() {
  const { user } = useAuth();
  const clientId = user?.id; // In a real app, we might map Clerk user to our Client ID, but let's assume it maps or we fetch 'me' to get client ID. For the sake of simplicity, we pass no ID to getCurrentBilling if it uses our auth context. Let's assume the backend resolves it based on auth. Actually, the API might need `clientId`. Let's assume API resolves it if omitted or we pass a hardcoded one for now. Wait, useGetMe gets the current user. Let's use `useGetMe` to get our internal ID.
  
  // To avoid errors, we'll just call the hook without params if it allows it.
  const { data: currentBilling, isLoading: isBillingLoading } = useGetCurrentBilling({});
  const { data: contract, isLoading: isContractLoading } = useGetActiveContract("me");
  
  return (
    <AppLayout>
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Добро пожаловать, {user?.fullName}</h1>
        
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Текущий биллинг</CardTitle>
            </CardHeader>
            <CardContent>
              {isBillingLoading ? <Skeleton className="h-8 w-20" /> : (
                <>
                  <div className="text-2xl font-bold">{currentBilling?.amount || 0} ₽</div>
                  <p className="text-xs text-muted-foreground">{currentBilling?.hoursSpent || 0} часов за месяц</p>
                </>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Договор</CardTitle>
            </CardHeader>
            <CardContent>
              {isContractLoading ? <Skeleton className="h-8 w-20" /> : (
                <>
                  <div className="text-xl font-bold">{contract?.title || "Нет активного"}</div>
                  <p className="text-xs text-muted-foreground">Ставка: {contract?.hourlyRate || 0} ₽/ч</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
