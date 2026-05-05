import { useEffect, useRef } from "react";
import { ClerkProvider, useClerk, Show } from "@clerk/react";
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { ruRU } from "@clerk/localizations";
import NotFound from "@/pages/not-found";

import Home from "./pages/home";
import SignInPage from "./pages/sign-in";
import SignUpPage from "./pages/sign-up";
import RoleSelectPage from "./pages/role-select";

import ManagerRoutes from "./routes/manager";
import LawyerRoutes from "./routes/lawyer";
import ClientRoutes from "./routes/client";

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

const clerkAppearance = {
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-card border border-border shadow-md rounded-xl w-[400px] max-w-full",
    headerTitle: "text-foreground font-bold",
    headerSubtitle: "text-muted-foreground",
    formFieldLabel: "text-foreground",
    formFieldInput: "bg-background border-input text-foreground",
    formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90",
    footerActionText: "text-muted-foreground",
    footerActionLink: "text-primary hover:text-primary/90",
  },
  variables: {
    colorPrimary: "hsl(var(--primary))",
    colorBackground: "hsl(var(--background))",
    colorText: "hsl(var(--foreground))",
    colorDanger: "hsl(var(--destructive))",
  },
};

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function ProtectedRoute({ component: Component, allowedRoles }: { component: any, allowedRoles?: string[] }) {
  // We'll implement a proper auth guard here later, for now just rendering the component
  return <Component />;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      __internal_clerkJSUrl={`${window.location.origin}/clerk.browser.js`}
      __internal_clerkUIUrl={`${window.location.origin}/ui.browser.js`}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        ...ruRU,
        signIn: {
          ...ruRU.signIn,
          start: {
            ...(ruRU.signIn as any)?.start,
            title: "Добро пожаловать в LegalDesk",
            subtitle: "Войдите в свою учётную запись",
          },
        },
        signUp: {
          ...ruRU.signUp,
          start: {
            ...(ruRU.signUp as any)?.start,
            title: "Регистрация в LegalDesk",
            subtitle: "Создайте учётную запись",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          <Route path="/role-select" component={RoleSelectPage} />
          
          <Route path="/manager/*?" component={() => <ProtectedRoute component={ManagerRoutes} />} />
          <Route path="/lawyer/*?" component={() => <ProtectedRoute component={LawyerRoutes} />} />
          <Route path="/client/*?" component={() => <ProtectedRoute component={ClientRoutes} />} />

          <Route component={NotFound} />
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <TooltipProvider>
        <WouterRouter base={basePath}>
          <ClerkProviderWithRoutes />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
