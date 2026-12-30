export type Role = "student" | "staff";
export interface Room { roomId: string; roomName: string; location: string; capacity: number; facilities: string[]; status: "AVAILABLE" | "MAINTENANCE"; }
export interface Booking { bookingId: string; roomId: string; userId?: string; roomName?: string; userName?: string; startTime: string; endTime: string; status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"; optimistic?: boolean; }
export interface Page<T> { preview?: boolean; data: T[]; meta: { page: number; limit: number; total: number; totalPages: number }; }
export interface BookingInput { roomId: string; startTime: string; endTime: string; }
