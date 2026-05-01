import { Switch, Route } from "wouter";
import ClientDashboard from "@/pages/client/dashboard";
import ClientConsultations from "@/pages/client/consultations";

export default function ClientRoutes() {
  return (
    <Switch>
      <Route path="/client" component={ClientDashboard} />
      <Route path="/client/consultations" component={ClientConsultations} />
      
      {/* We will implement these next */}
      {/* 
      <Route path="/client/consultations/new" component={ClientNewConsultation} />
      <Route path="/client/consultations/:id" component={ClientConsultationDetail} />
      <Route path="/client/documents" component={ClientDocuments} />
      <Route path="/client/billing" component={ClientBilling} />
      */}
    </Switch>
  );
}
