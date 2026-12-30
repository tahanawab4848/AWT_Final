import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { StaffPanel } from "@/components/staff-panel";
export const dynamic = "force-dynamic";
export const metadata = { title: "Staff workspace" };
export default async function StaffPage() { const session = await getServerSession(authOptions); if (!session) redirect("/login?callbackUrl=/staff"); if (session.user.role !== "staff") redirect("/dashboard"); return <StaffPanel name={session.user.name || "Staff"}/>; }