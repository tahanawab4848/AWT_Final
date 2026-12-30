"use client";
import { FormEvent, useState } from "react";
import { CalendarPlus, AlertCircle } from "lucide-react";
import type { Room, BookingInput } from "@/lib/types";
type Props = { rooms: Room[]; initialRoomId?: string; onSubmit: (value: BookingInput) => void; pending?: boolean; error?: string; success?: string };
export function BookingForm({ rooms, initialRoomId = "", onSubmit, pending, error, success }: Props) {
 const [roomId, setRoomId] = useState(initialRoomId), [date, setDate] = useState(""), [start, setStart] = useState(""), [end, setEnd] = useState(""), [validation, setValidation] = useState("");
 const selected = rooms.find(r=>r.roomId===roomId);
 const minutes = (time:string) => Number(time.slice(0,2))*60 + Number(time.slice(3,5));
 const duration = minutes(end)-minutes(start);
 function setDuration(length:number) {
   const finish = minutes(start)+length;
   setEnd(String(Math.floor(finish/60)).padStart(2,"0")+":"+String(finish%60).padStart(2,"0"));
   setValidation("");
 }
 function submit(e: FormEvent) {
   e.preventDefault(); setValidation("");
   if (!roomId || !date || !start || !end) { setValidation("Please select a room, date, start time and end time."); return; }
   const s = new Date(date + "T" + start + ":00+05:00"), t = new Date(date + "T" + end + ":00+05:00");
   if (s.getTime() <= Date.now() || t <= s || Number.isNaN(s.getTime()) || Number.isNaN(t.getTime())) { setValidation("Choose a future start time and a later end time."); return; }
   if (+t - +s > 4*60*60*1000) { setValidation("A reservation cannot exceed four hours."); return; }
   onSubmit({ roomId, startTime: s.toISOString(), endTime: t.toISOString() });
 }
 return <form onSubmit={submit} noValidate className="form-stack"><label htmlFor="room">Study room</label><select id="room" value={roomId} onChange={e => setRoomId(e.target.value)}><option value="">Select a room</option>{rooms.map(r => <option key={r.roomId} value={r.roomId} disabled={r.status !== "AVAILABLE"}>{r.roomName} · {r.location}{r.status !== "AVAILABLE" ? " (Maintenance)" : ""}</option>)}</select>
   {selected && <div className="room-summary"><strong>{selected.roomName}</strong> | {selected.capacity} seats <br/>{selected.facilities.join(", ")}</div>}
   <label htmlFor="date">Date</label><input id="date" type="date" value={date} onChange={e=>setDate(e.target.value)} min={new Date(Date.now()+5*3600000).toISOString().slice(0,10)}/>
   <div className="form-row"><label>Start time<input aria-label="Start time" type="time" value={start} onChange={e=>setStart(e.target.value)}/></label><label>End time<input aria-label="End time" type="time" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
   {start && <div className="durations" role="group" aria-label="Session length">
    {[30,60,90,120].map(length=><button className="filter-btn" key={length} type="button" disabled={minutes(start)+length>=1440} aria-pressed={duration===length} onClick={()=>setDuration(length)}>{length%60 ? length+" min" : length/60+" hr"}</button>)}
   </div>}
   {start && end && duration>0 && <strong className="session-length">{duration} minutes selected</strong>}
   <p className="field-hint">All times are Pakistan Standard Time (PKT). Maximum 4 hours.</p>
   {(validation || error) && <div className="notice error" role="alert"><AlertCircle size={18}/><span>{validation || error}</span></div>}{success && !pending && !error && !validation && <div className="notice success" role="status">{success}</div>}
   <button type="submit" className="btn btn-primary btn-lg w-full" disabled={pending}><CalendarPlus size={19}/>{pending ? "Creating booking…" : "Create booking"}</button>
 </form>;
}