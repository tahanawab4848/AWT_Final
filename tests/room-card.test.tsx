import { render, screen } from "@testing-library/react";
import { RoomCard } from "@/components/room-card";
const room = {roomId:"room-1",roomName:"SR-101",location:"Library, Floor 1",capacity:4,facilities:["whiteboard"],status:"AVAILABLE" as const};
test("resource card displays availability, capacity and correct detail link", () => {
 render(<RoomCard room={room}/>);
 expect(screen.getByText("Available")).toBeVisible();
 expect(screen.getByText("4 people")).toBeVisible();
 expect(screen.getByRole("link",{name:"View room"})).toHaveAttribute("href","/resources/room-1");
});
