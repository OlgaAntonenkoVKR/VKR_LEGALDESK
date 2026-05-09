import { Switch, Route } from "wouter";
import ManagerDashboard from "@/pages/manager/dashboard";
import ManagerClients from "@/pages/manager/clients";
import ManagerEmployees from "@/pages/manager/employees";
import ManagerTasks from "@/pages/manager/tasks";
import ManagerNewClient from "@/pages/manager/client-new";
import ManagerClientDetail from "@/pages/manager/client-detail";
import ManagerNewTask from "@/pages/manager/task-new";
import ManagerCalendar from "@/pages/manager/calendar";
import ManagerBroadcast from "@/pages/manager/broadcast";
import ManagerAnalytics from "@/pages/manager/analytics";
import ManagerConsultations from "@/pages/manager/consultations";
import ManagerConsultationDetail from "@/pages/manager/consultation-detail";
import ManagerBillingPage from "@/pages/manager/billing";

export default function ManagerRoutes() {
  return (
    <Switch>
      <Route path="/manager" component={ManagerDashboard} />
      <Route path="/manager/clients/new" component={ManagerNewClient} />
      <Route path="/manager/clients/:id" component={ManagerClientDetail} />
      <Route path="/manager/clients" component={ManagerClients} />
      <Route path="/manager/employees" component={ManagerEmployees} />
      <Route path="/manager/tasks/new" component={ManagerNewTask} />
      <Route path="/manager/tasks" component={ManagerTasks} />
      <Route path="/manager/consultations/:id" component={ManagerConsultationDetail} />
      <Route path="/manager/consultations" component={ManagerConsultations} />
      <Route path="/manager/billing" component={ManagerBillingPage} />
      <Route path="/manager/calendar" component={ManagerCalendar} />
      <Route path="/manager/broadcast" component={ManagerBroadcast} />
      <Route path="/manager/analytics" component={ManagerAnalytics} />
    </Switch>
  );
}
