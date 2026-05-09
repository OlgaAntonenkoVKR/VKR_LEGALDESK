import { Switch, Route } from "wouter";
import LawyerDashboard from "@/pages/lawyer/dashboard";
import LawyerConsultations from "@/pages/lawyer/consultations";
import LawyerConsultationDetail from "@/pages/lawyer/consultation-detail";
import LawyerClients from "@/pages/lawyer/clients";
import LawyerClientDetail from "@/pages/lawyer/client-detail";
import LawyerTasks from "@/pages/lawyer/tasks";
import LawyerCalendar from "@/pages/lawyer/calendar";
import LawyerBilling from "@/pages/lawyer/billing";

export default function LawyerRoutes() {
  return (
    <Switch>
      <Route path="/lawyer" component={LawyerDashboard} />
      <Route path="/lawyer/consultations/:id" component={LawyerConsultationDetail} />
      <Route path="/lawyer/consultations" component={LawyerConsultations} />
      <Route path="/lawyer/clients/:id" component={LawyerClientDetail} />
      <Route path="/lawyer/clients" component={LawyerClients} />
      <Route path="/lawyer/tasks" component={LawyerTasks} />
      <Route path="/lawyer/billing" component={LawyerBilling} />
      <Route path="/lawyer/calendar" component={LawyerCalendar} />
    </Switch>
  );
}
