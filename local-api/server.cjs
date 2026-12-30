// Local development API for the Variant 2 contract. Node >= 22.13; no npm dependencies.
const http = require("node:http");
const { DatabaseSync } = require("node:sqlite");
const { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHmac } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };
const passwordHash = (password, salt = randomBytes(16).toString("hex")) => salt + ":" + scryptSync(password, salt, 64).toString("hex");
function matches(password, hash) { const [salt, value] = hash.split(":"); return timingSafeEqual(Buffer.from(value,"hex"), Buffer.from(passwordHash(password,salt).split(":")[1],"hex")); }
const encode = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");
const makeToken = (user, secret) => { const payload=encode({sub:user.id,role:user.role,exp:Math.floor(Date.now()/1000)+7200}); const unsigned=encode({alg:"HS256",typ:"JWT"})+"."+payload; return unsigned+"."+createHmac("sha256",secret).update(unsigned).digest("base64url"); };
function tokenUser(req, secret, role) {
 const token = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : "";
 let user;
 try {
  const [h,p,s,...extra]=token.split("."); if(extra.length||!h||!p||!s) throw new Error();
  const actual=Buffer.from(s), expected=Buffer.from(createHmac("sha256",secret).update(h+"."+p).digest("base64url"));
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected)) throw new Error();
  user=JSON.parse(Buffer.from(p,"base64url")); if(!user.sub||user.exp<=Date.now()/1000) throw new Error();
 } catch { fail(401,"Missing, invalid or expired access token."); }
 if(role&&user.role!==role) fail(403,"You do not have permission to perform this operation.");
 return user;
}
const catalog = [
 ["SR-101","Library, Floor 1",4,["whiteboard","power outlets"],"AVAILABLE"],["SR-102","Library, Floor 1",6,["projector","whiteboard"],"AVAILABLE"],["SR-201","Library, Floor 2",8,["projector","video conferencing"],"AVAILABLE"],["SR-202","Library, Floor 2",4,["whiteboard","power outlets"],"AVAILABLE"],["SR-301","Library, Floor 3",10,["projector","conference table"],"AVAILABLE"],["SR-302","Library, Floor 3",2,["power outlets","quiet study"],"AVAILABLE"],["SR-401","Learning Commons",6,["monitor","whiteboard"],"AVAILABLE"],["SR-402","Learning Commons",4,["whiteboard","power outlets"],"MAINTENANCE"]
];
function init(filename) {
 if(filename!==":memory:")fs.mkdirSync(path.dirname(filename),{recursive:true});
 const db=new DatabaseSync(filename); db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
 db.exec("CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','staff'))); CREATE TABLE IF NOT EXISTS rooms(roomId TEXT PRIMARY KEY, roomName TEXT NOT NULL, location TEXT NOT NULL, capacity INTEGER NOT NULL, facilities TEXT NOT NULL, status TEXT NOT NULL); CREATE TABLE IF NOT EXISTS bookings(bookingId TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id), roomId TEXT NOT NULL REFERENCES rooms(roomId), startTime TEXT NOT NULL, endTime TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED','CANCELLED')), CHECK(endTime>startTime)); CREATE INDEX IF NOT EXISTS booking_room_time ON bookings(roomId,startTime,endTime);");
 const insertUser=db.prepare("INSERT OR IGNORE INTO users VALUES (?,?,?,?,?)");
 for(const [id,username,name,role] of [["student-1","student1","Demo Student","student"],["staff-1","staff1","Library Staff","staff"]])if(!db.prepare("SELECT 1 FROM users WHERE username=?").get(username))insertUser.run(id,username,name,passwordHash("pass1234"),role);
 const insertRoom=db.prepare("INSERT OR IGNORE INTO rooms VALUES (?,?,?,?,?,?)");
 catalog.forEach((r,i)=>insertRoom.run("00000000-0000-4000-8000-"+String(i+1).padStart(12,"0"),r[0],r[1],r[2],JSON.stringify(r[3]),r[4]));
 return db;
}
const formatRoom = r => ({...r,facilities:JSON.parse(r.facilities)});
function paging(items, params) { const page=Math.max(1,parseInt(params.get("page")||"1",10)||1),limit=Math.min(100,Math.max(1,parseInt(params.get("limit")||"10",10)||10));return {data:items.slice((page-1)*limit,page*limit),meta:{page,limit,total:items.length,totalPages:Math.ceil(items.length/limit)}}; }
async function body(req) { let text=""; for await(const chunk of req){text+=chunk;if(text.length>100000)fail(413,"Body too large.");}try{return JSON.parse(text);}catch{fail(422,"Invalid JSON input.");} }
const bookingsSql="SELECT b.*,r.roomName,u.name AS userName FROM bookings b JOIN rooms r ON r.roomId=b.roomId JOIN users u ON u.id=b.userId";
function createApi({filename=path.join(__dirname,"data","booking.sqlite"),secret=process.env.JWT_SECRET||randomBytes(32).toString("hex")}={}) {
 const db=init(filename);
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost"), pathname=url.pathname, method=req.method;
  const correlation=typeof req.headers["x-correlation-id"]==="string"?req.headers["x-correlation-id"]:randomUUID();
  res.setHeader("x-correlation-id",correlation);res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");
  const send=(status,value)=>{res.statusCode=status;res.end(JSON.stringify(value));};
  try {
   if(method==="GET"&&pathname==="/health")return send(200,{status:"ok"});
   if(method==="POST"&&pathname==="/api/v1/auth/login"){
    const input=await body(req);const user=typeof input?.username==="string"?db.prepare("SELECT * FROM users WHERE username=?").get(input.username.toLowerCase()):null;
    if(!user||typeof input.password!=="string"||!matches(input.password,user.password))fail(401,"Invalid username or password.");
    return send(200,{accessToken:makeToken(user,secret),user:{id:user.id,name:user.name,username:user.username,role:user.role}});
   }
   if(method==="GET"&&pathname==="/api/v1/resources"){
    const q=(url.searchParams.get("q")||"").trim().toLowerCase();
    const list=db.prepare("SELECT * FROM rooms ORDER BY roomName").all().map(formatRoom).filter(r=>!q||[r.roomName,r.location,...r.facilities].join(" ").toLowerCase().includes(q));
    return send(200,paging(list,url.searchParams));
   }
   const detail=pathname.match(/^\/api\/v1\/resources\/([^/]+)$/);
   if(method==="GET"&&detail){const r=db.prepare("SELECT * FROM rooms WHERE roomId=?").get(decodeURIComponent(detail[1]));if(!r)fail(404,"Room not found.");return send(200,formatRoom(r));}
   if(method==="GET"&&pathname==="/api/v1/bookings/mine"){
    const u=tokenUser(req,secret,"student");const list=db.prepare(bookingsSql+" WHERE b.userId=? ORDER BY b.startTime DESC").all(u.sub);return send(200,paging(list,new URLSearchParams({page:"1",limit:"100"})));
   }
   if(method==="POST"&&pathname==="/api/v1/bookings"){
    const u=tokenUser(req,secret,"student");const input=await body(req);const {roomId,startTime,endTime}=input||{};
    const s=new Date(startTime),e=new Date(endTime);
    if(typeof roomId!=="string"||!roomId||typeof startTime!=="string"||typeof endTime!=="string"||!Number.isFinite(+s)||!Number.isFinite(+e)||+s<=Date.now()||+e<=+s||+e-+s>14400000)fail(422,"Select a valid future time slot of up to four hours.");
    const start=s.toISOString(),end=e.toISOString(),id=randomUUID();
    db.exec("BEGIN IMMEDIATE");
    try {
     const r=db.prepare("SELECT * FROM rooms WHERE roomId=?").get(roomId);if(!r)fail(422,"Select an existing room.");if(r.status!=="AVAILABLE")fail(409,"Room is under maintenance.");
     if(db.prepare("SELECT 1 FROM bookings WHERE roomId=? AND status IN ('PENDING','APPROVED') AND startTime<? AND endTime>?").get(roomId,end,start))fail(409,"Time slot overlaps another booking.");
     db.prepare("INSERT INTO bookings VALUES(?,?,?,?,?,?)").run(id,u.sub,roomId,start,end,"PENDING");db.exec("COMMIT");
    }catch(error){db.exec("ROLLBACK");throw error;}
    return send(201,db.prepare(bookingsSql+" WHERE b.bookingId=?").get(id));
   }
   if(method==="GET"&&pathname==="/api/v1/staff/bookings"){
    tokenUser(req,secret,"staff");const list=db.prepare(bookingsSql+" ORDER BY b.startTime DESC").all();return send(200,paging(list,url.searchParams));
   }
   const change=pathname.match(/^\/api\/v1\/bookings\/([^/]+)\/status$/);
   if(method==="PATCH"&&change){
    tokenUser(req,secret,"staff");const {status}=await body(req)||{};if(!["APPROVED","REJECTED","CANCELLED"].includes(status))fail(422,"Invalid booking status.");
    const id=decodeURIComponent(change[1]); db.exec("BEGIN IMMEDIATE");
    try{const b=db.prepare("SELECT * FROM bookings WHERE bookingId=?").get(id);if(!b)fail(404,"Booking not found.");
     if(!((b.status==="PENDING"&&["APPROVED","REJECTED","CANCELLED"].includes(status))||(b.status==="APPROVED"&&status==="CANCELLED")))fail(409,"Only forward status changes are allowed.");
     db.prepare("UPDATE bookings SET status=? WHERE bookingId=?").run(status,id);db.exec("COMMIT");
    }catch(error){db.exec("ROLLBACK");throw error;}
    return send(200,db.prepare(bookingsSql+" WHERE b.bookingId=?").get(id));
   }
   fail(404,"Endpoint not found.");
  }catch(error){if(!error.status)console.error("API error:",error.message);return send(error.status||500,{message:error.status?error.message:"Internal server error.",error:error.status===409?"BOOKING_CONFLICT":"REQUEST_ERROR"});}
 });
 server.on("close",()=>db.close());return server;
}
if(require.main===module){const port=Number(process.env.API_PORT||4000);createApi().listen(port,"127.0.0.1",()=>console.log("Nookademia local API ready: http://127.0.0.1:"+port+"/api/v1"));}
module.exports={createApi};
