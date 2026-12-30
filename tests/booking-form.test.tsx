import { render, screen, fireEvent } from "@testing-library/react";
import { BookingForm } from "@/components/booking-form";
test("empty booking form displays validation and does not submit", () => {
 const onSubmit=jest.fn();
 render(<BookingForm rooms={[]} onSubmit={onSubmit}/>);
 fireEvent.click(screen.getByRole("button",{name:"Create booking"}));
 expect(screen.getByRole("alert")).toHaveTextContent("Please select a room, date, start time and end time.");
 expect(onSubmit).not.toHaveBeenCalled();
});
