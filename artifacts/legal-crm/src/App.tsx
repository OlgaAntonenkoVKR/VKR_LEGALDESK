import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";

import Home from "./pages/home";
import SignInPage from "./pages/sign-in";
import AcceptInvitePage from "./pages/accept-invite";
import AdminPage from "./pages/admin/index";
import NotFound from "@/pages/not-found";

import ManagerRoutes from "./routes/manager";
import LawyerRoutes from "./routes/lawyer";
import ClientRoutes from "./routes/client";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function AppRoutes() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/sign-in" component={SignInPage} />
      <Route path="/accept-invite" component={AcceptInvitePage} />
      <Route path="/admin" component={() => <ProtectedRoute component={AdminPage} allowedRoles={["admin"]} />} />
      <Route path="/manager/*?" component={() => <ProtectedRoute component={ManagerRoutes} allowedRoles={["manager"]} />} />
      <Route path="/lawyer/*?" component={() => <ProtectedRoute component={LawyerRoutes} allowedRoles={["lawyer"]} />} />
      <Route path="/client/*?" component={() => <ProtectedRoute component={ClientRoutes} allowedRoles={["client"]} />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <TooltipProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <WouterRouter base={basePath}>
              <AppRoutes />
            </WouterRouter>
          </AuthProvider>
        </QueryClientProvider>
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
