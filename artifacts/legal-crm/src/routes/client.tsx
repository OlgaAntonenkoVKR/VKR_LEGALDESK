import { Switch, Route } from "wouter";
import ClientDashboard from "@/pages/client/dashboard";
import ClientConsultations from "@/pages/client/consultations";
import ClientNewConsultation from "@/pages/client/consultation-new";
import ClientConsultationDetail from "@/pages/client/consultation-detail";
import ClientDocuments from "@/pages/client/documents";
import ClientBilling from "@/pages/client/billing";

export default function ClientRoutes() {
  return (
    <Switch>
      <Route path="/client" component={ClientDashboard} />
      <Route path="/client/consultations/new" component={ClientNewConsultation} />
      <Route path="/client/consultations/:id" component={ClientConsultationDetail} />
      <Route path="/client/consultations" component={ClientConsultations} />
      <Route path="/client/documents" component={ClientDocuments} />
      <Route path="/client/billing" component={ClientBilling} />
    </Switch>
  );
}