import catalog from "./catalog.json";
import type { Room, Page } from "./types";
import { upstream, ApiError } from "./api";

const previewRooms = catalog as Room[];
function validRoom(value: Room) {
  return typeof value?.roomId === "string" && typeof value.roomName === "string" &&
    Array.isArray(value.facilities) && typeof value.capacity === "number";
}
export async function rooms(page = 1, q = "", limit = 6, correlationId?:string): Promise<Page<Room>> {
  const params = new URLSearchParams({page:String(page), limit:String(limit), q});
  try {
    const result = await upstream<Page<Room>>("/resources?" + params, {
      cache:"no-store", correlationId, signal:AbortSignal.timeout(4000)
    });
    if (!Array.isArray(result?.data) || !result.data.every(validRoom) || !Number.isFinite(result.meta?.total)) {
      throw new Error("Invalid catalogue");
    }
    return result;
  } catch {
    const needle = q.trim().toLowerCase();
    const filtered = previewRooms.filter(r => [r.roomName, r.location, ...r.facilities]
      .join(" ").toLowerCase().includes(needle));
    return { preview:true, data:filtered.slice((page-1)*limit,page*limit),
      meta:{page,limit,total:filtered.length,totalPages:Math.ceil(filtered.length/limit)} };
  }
}

export async function room(id: string) {
  const sample = previewRooms.find(r => r.roomId === id);
  try {
    const result = await upstream<Room>("/resources/"+encodeURIComponent(id), {
      next:{revalidate:60}, signal:AbortSignal.timeout(4000)
    });
    if (!validRoom(result)) throw new Error("Invalid room");
    return { ...result, preview:false };
  } catch (error) {
    if (sample && (!(error instanceof ApiError) || error.status >= 500)) return { ...sample, preview:true };
    if (error instanceof ApiError && error.status === 404) throw error;
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new ApiError(404,"Room not found.");
    throw error;
  }
}