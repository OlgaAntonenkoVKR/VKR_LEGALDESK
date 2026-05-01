import { Switch, Route } from "wouter";
import LawyerDashboard from "@/pages/lawyer/dashboard";
import LawyerConsultations from "@/pages/lawyer/consultations";

export default function LawyerRoutes() {
  return (
    <Switch>
      <Route path="/lawyer" component={LawyerDashboard} />
      <Route path="/lawyer/consultations" component={LawyerConsultations} />
      
      {/* We will implement these next */}
      {/* 
      <Route path="/lawyer/clients" component={LawyerClients} />
      <Route path="/lawyer/clients/:id" component={LawyerClientDetail} />
      <Route path="/lawyer/consultations/:id" component={LawyerConsultationDetail} />
      <Route path="/lawyer/tasks" component={LawyerTasks} />
      <Route path="/lawyer/calendar" component={LawyerCalendar} />
      */}
    </Switch>
  );
}
