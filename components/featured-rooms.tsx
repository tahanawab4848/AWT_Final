"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { clientApi } from "@/lib/api";
import type { Page, Room } from "@/lib/types";
import { RoomCard } from "./room-card";

const categories = ["All rooms", "Small groups", "6+ seats", "Whiteboard", "Projector"];
export function FeaturedRooms() {
  const [category, choose] = useState(categories[0]);
  const query = useQuery({queryKey:["rooms"],queryFn:()=>clientApi<Page<Room>>("/api/resources?page=1&limit=100")});
  const matches = (query.data?.data || []).filter(room => {
    if (category === "All rooms") return true;
    if (category === "Small groups") return room.capacity <= 4;
    if (category === "6+ seats") return room.capacity >= 6;
    return room.facilities.some(f => f.toLowerCase().includes(category.toLowerCase()));
  });
  return <>
    <div className="filter-row">{categories.map(c=><button key={c} className={"filter-btn "+(category===c?"selected":"")} aria-pressed={category===c} onClick={()=>choose(c)}>{c}</button>)}</div>
    {query.data?.preview && <div className="preview-note">Sample rooms only. Live availability is offline. <button className="inline-link" disabled={query.isFetching} onClick={()=>query.refetch()}>{query.isFetching?"Checking...":"Retry"}</button></div>}
    {query.isPending ? <div className="rooms-grid" role="status" aria-label="Loading study rooms">{[1,2,3].map(n=><div className="placeholder-room" key={n}/>)}</div>
    : query.isError ? <div role="alert" className="notice error">Room listings are unavailable. <button className="inline-link" onClick={()=>query.refetch()}>Try again</button></div>
    : matches.length ? <div className="rooms-grid">{matches.slice(0,3).map(room=><RoomCard preview={query.data?.preview} key={room.roomId} room={room}/>)}</div>
    : <div className="empty-state">No matching rooms. <button className="inline-link" onClick={()=>choose(categories[0])}>Show all rooms</button></div>}
  </>;
}