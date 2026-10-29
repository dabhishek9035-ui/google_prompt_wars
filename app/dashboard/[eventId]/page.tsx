import { EventDashboardClient } from "@/components/dashboard/EventDashboardClient";

export const metadata = { title: "Event workspace" };

export default async function EventDashboardPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventDashboardClient eventId={eventId} />;
}
