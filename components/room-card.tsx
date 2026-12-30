import Link from "next/link";
import { ArrowUpRight, MapPin, Users } from "lucide-react";
import type { Room } from "@/lib/types";

export function roomPhoto(room: Room) {
  if (room.capacity >= 8) return "media";
  if (room.capacity >= 6) return "seminar";
  return room.roomName.endsWith("1") ? "quiet" : "reading";
}

export function RoomCard({room,preview}: {room:Room; preview?:boolean}) {
  const open = room.status === "AVAILABLE";
  return <article className="room-card">
    <div className={"room-photo "+roomPhoto(room)}>
      <span className={"status "+(preview?"status-neutral":open?"status-good":"status-warn")}><span className="status-dot"/>{preview?"Preview":open?"Available":"Maintenance"}</span>
    </div>
    <div className="room-title"><h3>{room.roomName}</h3><span><Users size={16}/> {room.capacity} people</span></div>
    <p className="room-location"><MapPin size={15}/>{room.location}</p>
    <div className="facilities">{room.facilities.map(f=><span key={f}>{f}</span>)}</div>
    <Link className="room-link" href={"/resources/"+encodeURIComponent(room.roomId)}>View room <ArrowUpRight size={18}/></Link>
  </article>;
}