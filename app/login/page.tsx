import { LoginForm } from "@/components/login-form";
import { BookOpen, CalendarDays, ShieldCheck } from "lucide-react";
export const metadata = { title: "Sign in" };
export default function Login({ searchParams }: { searchParams: { callbackUrl?: string } }) {
  const requested = searchParams.callbackUrl || "/dashboard";
  const safe = requested.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\") ? requested : "/dashboard";
  return <section className="shell login-section"><div className="login-panel"><div className="login-visual"><span className="brandmark"><BookOpen size={30}/></span><h1>Welcome to your campus study space.</h1><p>Sign in to reserve study rooms and manage your schedule.</p><div className="login-perk"><CalendarDays size={23}/><span>Easy room reservations</span></div><div className="login-perk"><ShieldCheck size={23}/><span>Secure campus access</span></div></div><div className="login-content"><span className="eyebrow">WELCOME BACK</span><h2>Sign in</h2><p>Use your campus booking account to continue.</p><LoginForm callbackUrl={safe}/></div></div></section>;
}