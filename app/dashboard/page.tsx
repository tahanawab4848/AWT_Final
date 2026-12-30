import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { Dashboard } from "@/components/dashboard";
export const dynamic = "force-dynamic";
export const metadata = { title: "My bookings" };
export default async function DashboardPage({ searchParams }: { searchParams: { roomId?: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login?callbackUrl=/dashboard");
  if (session.user.role !== "student") redirect("/staff");
  return <Dashboard name={session.user.name || "Student"} initialRoomId={typeof searchParams.roomId === "string" ? searchParams.roomId : ""}/>;
}