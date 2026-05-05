import { ClientsListPage } from "@/components/clients/ClientsListPage";

export default function ManagerClients() {
  return (
    <ClientsListPage
      linkPrefix="/manager/clients"
      showAddButton
      addButtonHref="/manager/clients/new"
      title="Клиенты"
    />
  );
}
