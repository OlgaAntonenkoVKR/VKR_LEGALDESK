import { useUser } from "@clerk/react";
import { Redirect, Route, Switch } from "wouter";

export function ProtectedRoute({ component: Component, allowedRoles }: { component: any, allowedRoles?: string[] }) {
  const { user, isLoaded } = useUser();

  if (!isLoaded) {
    return <div className="min-h-screen flex items-center justify-center">Загрузка...</div>;
  }

  if (!user) {
    return <Redirect to="/sign-in" />;
  }

  const role = user.publicMetadata?.role as string | undefined;
  
  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return <Redirect to="/" />;
  }

  return <Component />;
}
