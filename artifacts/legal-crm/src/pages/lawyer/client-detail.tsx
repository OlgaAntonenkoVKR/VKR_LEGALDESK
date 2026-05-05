import { ClientDetailPage } from "@/components/clients/ClientDetailPage";

export default function LawyerClientDetail() {
  return <ClientDetailPage readOnly={true} backHref="/lawyer/clients" consultationLinkBase="/lawyer/consultations" />;
}
