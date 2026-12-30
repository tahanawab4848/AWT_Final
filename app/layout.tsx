import type { Metadata } from "next";
import "./globals.css";
import "./studio.css";
import { Providers } from "@/components/providers";
import { Navigation, Footer } from "@/components/navigation";
export const metadata: Metadata = { title: { default: "Nookademia | Campus Room Booking", template: "%s | Nookademia" }, description: "Find your focus. Reserve a campus study room." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Providers><div className="site"><Navigation/><main className="main">{children}</main><Footer/></div></Providers></body></html>;
}