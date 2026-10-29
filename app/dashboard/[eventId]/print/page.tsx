import { PrintReportClient } from "@/components/dashboard/PrintReportClient";

export const metadata = { title: "Printable plan" };

export default async function PrintReportPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <PrintReportClient eventId={eventId} />;
}
