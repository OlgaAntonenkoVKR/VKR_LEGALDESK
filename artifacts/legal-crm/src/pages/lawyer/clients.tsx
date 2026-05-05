import { ClientsListPage } from "@/components/clients/ClientsListPage";

export default function LawyerClients() {
  return (
    <ClientsListPage
      linkPrefix="/lawyer/clients"
      title="Мои клиенты"
    />
  );
}
