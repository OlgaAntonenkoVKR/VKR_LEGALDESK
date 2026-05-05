import { ClientDetailPage } from "@/components/clients/ClientDetailPage";

export default function ManagerClientDetail() {
  return <ClientDetailPage readOnly={false} backHref="/manager/clients" consultationLinkBase="/manager/consultations" />;
}
