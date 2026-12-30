"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { BookOpen, ArrowUpRight, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
export function Navigation() {
  const path = usePathname(); const { data: session, status } = useSession(); const [open, setOpen] = useState(false);
  const links = [{ href: "/", label: "Home" }, { href: "/resources", label: "Study rooms" }, ...(session ? [{ href: session.user.role === "staff" ? "/staff" : "/dashboard", label: session.user.role === "staff" ? "Staff workspace" : "My bookings" }] : [{href:"/dashboard",label:"My bookings"}]), {href:"/#guide",label:"Booking help"}];
  return <header className="header"><div className="shell nav">
    <Link href="/" className="brand" onClick={() => setOpen(false)}><span className="brandmark"><BookOpen size={22} strokeWidth={2.2}/></span><span>Nook<span className="brand-accent">ademia.</span></span></Link>
    <button className="mobile-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? <X/> : <Menu/>}</button>
    <nav aria-label="Main navigation" className={"nav-links " + (open ? "open" : "")}>{links.map(link => <Link key={link.href} href={link.href} className={(link.href === "/" ? path === "/" : path?.startsWith(link.href)) ? "nav-active" : ""} onClick={() => setOpen(false)}>{link.label}</Link>)}</nav>
    <div className="nav-account">{status === "loading" ? <span className="muted text-sm">Checking session…</span> : session ? <><span className="account"><span className="avatar">{session.user.name?.slice(0,1) || "U"}</span><span><b>{session.user.name}</b><small>{session.user.role}</small></span></span><button className="icon-btn" title="Sign out" aria-label="Sign out" onClick={() => signOut({ callbackUrl: "/" })}><LogOut size={19}/></button></> : <Link href="/login" className="btn btn-primary nav-signin">Sign in <ArrowUpRight size={16}/></Link>}</div>
  </div></header>;
}
export function Footer() {
  return <footer className="footer"><div className="shell footer-inner"><div><Link href="/" className="brand footer-brand"><span className="brandmark"><BookOpen size={18}/></span>Nookademia.</Link><p>Room images are illustrative.</p></div><div className="footer-credit"><b>Muhammad Taha Nawab</b><span>FA23-BCS-112 · CSC337 Advanced Web Technologies</span></div><div className="footer-links"><Link href="/resources">Study rooms</Link><Link href="/api/health">System status</Link></div></div></footer>;
}
