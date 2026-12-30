"use client";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus, CheckCircle2, Clock3, BookOpen, ArrowUpRight, RefreshCw, AlertCircle } from "lucide-react";
import { clientApi, formatDate, formatTime, ApiError } from "@/lib/api";
import type { Room, Booking, BookingInput, Page } from "@/lib/types";
import { BookingForm } from "./booking-form";
import { useState } from "react";
const bookingKey = ["my-bookings"];
export function BookingStatus({ status, optimistic }: { status: Booking["status"]; optimistic?: boolean }) {
 return <span className={"status " + (status === "APPROVED" ? "status-good" : status === "PENDING" ? "status-warn" : "status-neutral")}><span className="status-dot"/>{optimistic ? "Saving…" : status.charAt(0)+status.slice(1).toLowerCase()}</span>;
}
export function Dashboard({ name, initialRoomId }: { name: string; initialRoomId: string }) {
 const qc = useQueryClient(), [message, setMessage] = useState(""), [success, setSuccess] = useState("");
 const [view,setView] = useState("All");
 const mine = useQuery({ queryKey: bookingKey, queryFn: () => clientApi<Page<Booking>>("/api/bookings") });
 const catalogue = useQuery({ queryKey: ["rooms"], queryFn: () => clientApi<Page<Room>>("/api/resources?page=1&limit=100") });
 const roomList = catalogue.data?.data || [];
 const mutation = useMutation({
  mutationFn: (input: BookingInput) => clientApi<Booking>("/api/bookings", { method: "POST", body: JSON.stringify(input) }),
  onMutate: async (input) => {
    setView("All"); setMessage(""); setSuccess(""); await qc.cancelQueries({queryKey: bookingKey});
    const previous = qc.getQueryData<Page<Booking>>(bookingKey);
    const tempId = "optimistic-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
    const optimistic: Booking = { ...input, bookingId: tempId, roomName: roomList.find(r=>r.roomId===input.roomId)?.roomName, status:"PENDING", optimistic:true };
    qc.setQueryData<Page<Booking>>(bookingKey, old => ({ data:[optimistic,...(old?.data || [])], meta: { page:1, limit:100, total:(old?.meta.total || 0)+1, totalPages:1 } }));
    return { previous, tempId };
  },
  onError: (err, _input, context) => { if (context?.previous) qc.setQueryData(bookingKey, context.previous); else qc.setQueryData(bookingKey, {data:[],meta:{page:1,limit:100,total:0,totalPages:0}}); setMessage(err instanceof ApiError ? err.message : "Booking could not be created. Please try again."); },
  onSuccess: (booking, input, context) => { qc.setQueryData<Page<Booking>>(bookingKey, old => old ? {...old,data:old.data.map(b=>b.bookingId===context?.tempId ? {...booking, roomName:booking.roomName || roomList.find(r=>r.roomId===input.roomId)?.roomName}:b)} : old); setSuccess("Booking created. Check My bookings for approval."); },
  onSettled: () => qc.invalidateQueries({queryKey:bookingKey})
 });
 const bookings = mine.data?.data || [];
 const shown = bookings.filter(b=>view==="All" || b.status===view.toUpperCase());
 const pending = bookings.filter(b=>b.status==="PENDING").length, approved = bookings.filter(b=>b.status==="APPROVED").length;
 return <section className="shell page-section"><div className="page-heading dashboard-heading"><div><span className="eyebrow">STUDENT WORKSPACE</span><h1>Welcome, {name.split(" ")[0]}.</h1><p>Track requests and plan your next session.</p></div><Link href="/resources" className="btn btn-secondary">Browse rooms <ArrowUpRight size={18}/></Link></div>
  <div className="stats-grid">{[{label:"Total bookings",value:mine.isLoading?"—":bookings.length,icon:BookOpen},{label:"Pending approval",value:mine.isLoading?"—":pending,icon:Clock3},{label:"Approved",value:mine.isLoading?"—":approved,icon:CheckCircle2}].map(({label,value,icon:Icon})=><div className="stat-card" key={label}><span className="step-icon"><Icon size={23}/></span><div><span>{label}</span><strong>{value}</strong></div></div>)}</div>
  <div className="dashboard-grid"><div className="panel bookings-panel"><div className="panel-heading"><div><h2>My bookings</h2><p>View and track your study room requests.</p></div><button className="icon-btn" aria-label="Refresh bookings" onClick={()=>mine.refetch()}><RefreshCw size={19} className={mine.isFetching?"spin":""}/></button></div>
  {bookings.length>0 && <div className="filter-row">{["All","Pending","Approved","Rejected","Cancelled"].map(item=><button type="button" className={"filter-btn "+(view===item?"selected":"")} key={item} aria-pressed={view===item} onClick={()=>setView(item)}>{item}</button>)}</div>}
  {mine.isLoading ? <div role="status" className="loading-state"><span className="loader"/> Loading your bookings…</div> : mine.isError ? <div className="notice error"><AlertCircle size={19}/><div>{mine.error.message}<button className="inline-link block" onClick={()=>mine.refetch()}>Try again</button></div></div> : bookings.length === 0 ? <div className="empty-state"><CalendarDays size={42}/><h3>No bookings yet</h3><p>Your first reservation will appear here.</p></div> : <div className="booking-list">{!shown.length && <div className="empty-state">No {view.toLowerCase()} bookings.</div>}{shown.map(b=><article key={b.bookingId} className={"booking-item "+(b.optimistic?"optimistic":"")}><div className="booking-calendar"><b>{new Date(b.startTime).toLocaleDateString("en-PK",{timeZone:"Asia/Karachi",day:"2-digit"})}</b><span>{new Date(b.startTime).toLocaleDateString("en-PK",{timeZone:"Asia/Karachi",month:"short"})}</span></div><div className="booking-info"><h3>{b.roomName || "Study room"}</h3><p>{formatDate(b.startTime)} · {formatTime(b.startTime)} – {formatTime(b.endTime)}</p></div><BookingStatus status={b.status} optimistic={b.optimistic}/></article>)}</div>}
  </div><aside className="panel create-panel"><div className="panel-heading"><div><span className="step-icon"><CalendarPlus size={23}/></span><h2>New booking</h2><p>Choose a room and a time slot.</p></div></div>{catalogue.isLoading?<div role="status" className="loading-state"><span className="loader"/> Loading rooms…</div>:catalogue.isError || catalogue.data?.preview?<div className="notice error">Room directory unavailable. <button className="inline-link" onClick={()=>catalogue.refetch()}>Retry</button></div>:<BookingForm rooms={roomList} initialRoomId={initialRoomId} pending={mutation.isPending || mine.isLoading || mine.isError} error={message} success={success} onSubmit={input=>mutation.mutate(input)}/>}</aside></div>
 </section>;
}