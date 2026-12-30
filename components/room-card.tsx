import Link from "next/link";
import { ArrowUpRight, Users, MapPin, DoorOpen, Monitor, Presentation, Armchair } from "lucide-react";
import type { Room } from "@/lib/types";
export function RoomCard({ room }: { room: Room }) {
  const available = room.status === "AVAILABLE";
  return <article className="room-card"><div className="room-card-top"><span className="room-icon"><DoorOpen size={23}/></span><span className={"status " + (available ? "status-good" : "status-warn")}><span className="status-dot"/>{available ? "Available" : "Maintenance"}</span></div>
    <h3>{room.roomName}</h3><p className="room-location"><MapPin size={15}/>{room.location}</p><div className="room-meta"><span><Users size={16}/> {room.capacity} people</span></div>
    <div className="facilities">{room.facilities.map((f) => <span key={f}>{/projector|screen|video/i.test(f) ? <Monitor size={13}/> : /board/i.test(f) ? <Presentation size={13}/> : <Armchair size={13}/>} {f}</span>)}</div>
    <Link className="room-link" href={"/resources/" + encodeURIComponent(room.roomId)}>View room <ArrowUpRight size={17}/></Link>
  </article>;
}