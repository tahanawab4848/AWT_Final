// Run during production builds with a dedicated Postgres database.
if (process.argv.includes("--if-configured") && (!process.env.DATABASE_URL || process.env.VERCEL_ENV === "preview")) process.exit(0);
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required");
const { pool, withTx } = require("../original-midterm/campus-booking/backend/src/db");
const bcrypt = require("bcryptjs");
const catalog = require("../lib/catalog.json");
const sql = require("fs").readFileSync("original-midterm/campus-booking/db/init.sql","utf8");
withTx(async client => {
  await client.query("SELECT pg_advisory_xact_lock(337112)");
  await client.query(sql);
  for (const room of catalog) {
    await client.query("INSERT INTO study_rooms(room_id,room_name,location,capacity,facilities,status) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
      [room.roomId,room.roomName,room.location,room.capacity,JSON.stringify(room.facilities),room.status]);
  }
  for (const role of ["student","staff"]) {
    const password = process.env[role.toUpperCase()+"_INITIAL_PASSWORD"];
    if (!password) continue;
    await client.query("INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING",
      [role==="student"?"Demo Student":"Library Staff",role+"1@cui.edu.pk",await bcrypt.hash(password,10),role.toUpperCase()]);
  }
}).catch(e=>{console.error("Database initialization failed",e.code || e.name);process.exitCode=1}).finally(()=>pool.end());
