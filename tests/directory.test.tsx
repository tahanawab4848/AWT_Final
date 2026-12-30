/** @jest-environment node */
import { room, rooms } from "@/lib/directory";
import { upstream } from "@/lib/api";
import catalog from "@/lib/catalog.json";
jest.mock("@/lib/api", () => ({ ...jest.requireActual("@/lib/api"), upstream: jest.fn() }));
const request = upstream as jest.Mock;
beforeEach(() => { request.mockReset().mockRejectedValue(new Error("offline")); });
test("offline directory paginates, filters and identifies sample details", async () => {
  const first = await rooms();
  expect(first.preview).toBe(true);
  expect(first.data).toHaveLength(6);
  expect((await rooms(2)).data).toHaveLength(2);
  const matches = await rooms(1, "WHITEBOARD");
  expect(matches.data.length).toBeGreaterThan(0);
  expect(matches.data.every(r => r.facilities.includes("whiteboard"))).toBe(true);
  expect(await room(first.data[0].roomId)).toMatchObject({preview:true});
});
test("valid empty results stay empty", async () => {
  const empty = {data:[],meta:{page:1,total:0,totalPages:0,limit:6}};
  request.mockResolvedValueOnce(empty);
  expect(await rooms()).toEqual(empty);
});
test("live results supersede the samples", async () => {
  const live = {...catalog[0], roomName:"New room"};
  request.mockResolvedValueOnce({data:[live],meta:{page:1,total:1,totalPages:1,limit:6}}).mockResolvedValueOnce(live);
  expect((await rooms()).data).toEqual([live]);
  expect(await room(live.roomId)).toEqual({...live,preview:false});
});
