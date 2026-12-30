import { roomPhoto } from "@/components/room-card";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, DoorOpen, MapPin, Users, Clock3, CheckCircle2, CalendarDays } from "lucide-react";
import { room, ApiError } from "@/lib/api";
export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() { return []; }
export default async function RoomDetails({ params }: { params: { id: string } }) {
  let r;
  try { r = await room(params.id); } catch (e) { if (e instanceof ApiError && e.status === 404) notFound(); throw e; }
  const available = r.status === "AVAILABLE";
  return <section className="shell page-section"><Link href="/resources" className="back-link"><ArrowLeft size={17}/> All study rooms</Link><div className="detail-grid"><div><div className={"detail-hero "+roomPhoto(r)}><span className="detail-icon"><DoorOpen size={50}/></span><span className={"status " + (available ? "status-good" : "status-warn")}><span className="status-dot"/>{available ? "Available" : "Maintenance"}</span><span className="detail-label">CAMPUS STUDY SPACE</span><h1>{r.roomName}</h1><p><MapPin size={19}/> {r.location}</p></div><div className="panel detail-content"><h2>Room overview</h2><p>Room image is illustrative. Check the listed facilities before reserving.</p><div className="detail-facts"><div><Users size={23}/><span><b>{r.capacity} people</b><small>Maximum capacity</small></span></div><div><Clock3 size={23}/><span><b>Up to 4 hours</b><small>Per reservation</small></span></div></div><h3>Facilities</h3><div className="facility-list">{r.facilities.map(f => <span key={f}><CheckCircle2 size={18}/>{f}</span>)}</div></div></div><aside className="panel booking-aside"><div className="step-icon"><CalendarDays size={24}/></div><h2>Reserve this room</h2><p>Sign in with your student account, choose your time slot, and send a booking request.</p><div className="booking-rule"><CheckCircle2 size={18}/><span>Overlapping slots are blocked automatically.</span></div>{available ? <Link href={"/dashboard?roomId=" + encodeURIComponent(r.roomId)} className="btn btn-primary btn-lg w-full">Book this room <ArrowRight size={19}/></Link> : <button className="btn btn-secondary w-full" disabled>Temporarily unavailable</button>}</aside></div></section>;
}