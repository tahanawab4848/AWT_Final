import Link from "next/link";
import { Search, SlidersHorizontal, ArrowLeft, ArrowRight, DoorOpen, AlertCircle } from "lucide-react";
import { rooms } from "@/lib/directory";
import { RoomCard } from "@/components/room-card";
import type { Page, Room } from "@/lib/types";
export const dynamic = "force-dynamic";
export const metadata = { title: "Study rooms" };
export default async function Resources({ searchParams }: { searchParams: { q?: string; page?: string } }) {
  const q = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0,100) : "";
  const page = Math.max(1, Number.parseInt(searchParams.page || "1", 10) || 1);
  let result: Page<Room> | null = null;
  try { result = await rooms(page, q); } catch {}
  const href = (p: number) => "/resources?" + new URLSearchParams({ q, page: String(p) });
  return <section className="shell page-section"><div className="page-heading"><span className="eyebrow">ROOM DIRECTORY</span><h1>Study rooms</h1><p>Search by room name, location or equipment.</p></div>
    <div className="search-panel"><form action="/resources" className="search-form"><label className="search-field"><Search size={21}/><input name="q" defaultValue={q} placeholder="Search rooms, buildings or facilities…" aria-label="Search study rooms"/></label><button className="btn btn-primary" type="submit"><SlidersHorizontal size={17}/> Search</button>{q && <Link className="btn btn-secondary" href="/resources">Clear</Link>}</form></div>
    <p hidden={!result?.preview} className="preview-note">Sample directory. Live availability and booking are offline.</p>{!result ? <div className="notice error"><AlertCircle size={22}/><div><b>Room directory unavailable</b><p>Could not reach the booking API. Please try again.</p><Link href="/resources" className="inline-link">Try again</Link></div></div> : <><div className="results-heading"><h2>{q ? "Search results" : "All study rooms"}</h2><span>{result.meta.total} {result.meta.total === 1 ? "room" : "rooms"} found</span></div>{result.data.length ? <div className="rooms-grid">{result.data.map(room => <RoomCard preview={result.preview} key={room.roomId} room={room}/>)}</div> : <div className="empty-state"><DoorOpen size={40}/><h3>No rooms found</h3><p>Try a different search or return to the full directory.</p><Link href="/resources" className="btn btn-secondary">Show all rooms</Link></div>}
      {result.meta.totalPages > 1 && <nav className="pagination" aria-label="Pagination">{page > 1 ? <Link href={href(page-1)} className="btn btn-secondary"><ArrowLeft size={17}/> Previous</Link> : <button className="btn btn-secondary" disabled><ArrowLeft size={17}/> Previous</button>}<span>Page {page} of {result.meta.totalPages}</span>{page < result.meta.totalPages ? <Link href={href(page+1)} className="btn btn-secondary">Next <ArrowRight size={17}/></Link> : <button className="btn btn-secondary" disabled>Next <ArrowRight size={17}/></button>}</nav>}</>}
  </section>;
}