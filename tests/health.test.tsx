/** @jest-environment node */
if (typeof globalThis.Request === "undefined") {
  const primitives = require("next/dist/compiled/@edge-runtime/primitives");
  for (const key of ["Request","Response","Headers","fetch","AbortController","AbortSignal","ReadableStream","TextEncoder","TextDecoder"]) { if (!(globalThis as any)[key]) (globalThis as any)[key] = primitives[key]; }
}
const { GET } = require("@/app/api/health/route");
const { NextRequest } = require("next/server");
const originalFetch=global.fetch;
afterEach(()=>{global.fetch=originalFetch;});
test("health returns 200 or 503 with dependency state and correlation ID",async()=>{
 const id="exam-FA23-BCS-112";
 const request=()=>new NextRequest("http://localhost:3000/api/health",{headers:{"x-correlation-id":id}});
 global.fetch=jest.fn().mockResolvedValue(new Response("{}",{status:200}));
 const healthy=await GET(request());
 expect(healthy.status).toBe(200);
 expect(healthy.headers.get("x-correlation-id")).toBe(id);
 expect(await healthy.json()).toMatchObject({status:"healthy",dependencies:{api:"up"}});
 global.fetch=jest.fn().mockRejectedValue(new Error("API unavailable"));
 const unhealthy=await GET(request());
 expect(unhealthy.status).toBe(503);
 expect(await unhealthy.json()).toMatchObject({status:"unhealthy",dependencies:{api:"down"}});
});
