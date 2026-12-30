import Link from "next/link";
import { ArrowUpRight, MapPin, Search, ArrowRight } from "lucide-react";
import { FeaturedRooms } from "@/components/featured-rooms";

export const dynamic = "force-static";

export default function Home() {
  return <div className="shell discovery">
    <section className="cover">
      <div className="cover-copy">
        <span className="campus"><MapPin size={16}/> COMSATS University Islamabad</span>
        <h1>Find your<br/><em>study space.</em></h1>
        <p>From quiet corners to group rooms, reserve a spot on campus for up to four hours.</p>
      </div>
      <form action="/resources" className="finder">
        <label><Search size={22}/><input type="search" name="q" aria-label="Search rooms" placeholder="Room, location or facility"/></label>
        <button className="btn btn-primary">Find rooms <ArrowRight size={18}/></button>
      </form>
    </section>
    <section className="browse">
      <div className="section-bar"><h2>Explore rooms</h2><Link href="/resources">View all rooms <ArrowUpRight size={18}/></Link></div>
      <FeaturedRooms/>
    </section>
    <section className="guide" id="guide">
      <h2>Booking essentials</h2>
      {[
        ["How do I reserve a room?", "Open a room, select Book this room and sign in with your student account. Choose your date and times, then submit the request."],
        ["When is my booking confirmed?", "Look for Approved in My bookings. Pending requests hold the slot while staff review them."],
        ["Can I book back-to-back sessions?", "Yes. If one reservation ends at 11 am, another can start at 11 am. Overlapping reservations are blocked."],
      ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    </section>
  </div>;
}