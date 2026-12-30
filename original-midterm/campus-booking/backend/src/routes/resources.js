const router=require('express').Router();
const {pool}=require('../db'); const wrap=require('../wrap'); const {HttpError}=require('../errors');
const fmt=r=>({roomId:r.room_id,roomName:r.room_name,location:r.location,capacity:r.capacity,facilities:r.facilities,status:r.status});
router.get('/',wrap(async(req,res)=>{
 const page=Math.max(1,parseInt(req.query.page||'1',10)||1),limit=Math.min(100,Math.max(1,parseInt(req.query.limit||'10',10)||10));
 const q=String(req.query.q||'').slice(0,100);const pattern='%'+q+'%';
 const where='WHERE room_name ILIKE $1 OR location ILIKE $1 OR facilities::text ILIKE $1';
 const total=(await pool.query('SELECT count(*)::int n FROM study_rooms '+where,[pattern])).rows[0].n;
 const {rows}=await pool.query('SELECT * FROM study_rooms '+where+' ORDER BY room_name LIMIT $2 OFFSET $3',[pattern,limit,(page-1)*limit]);
 res.json({data:rows.map(fmt),meta:{page,limit,total,totalPages:Math.ceil(total/limit)}});
}));
router.get('/:id',wrap(async(req,res)=>{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id))throw new HttpError(404,'NOT_FOUND','Room not found.');
 const {rows}=await pool.query('SELECT * FROM study_rooms WHERE room_id=$1',[req.params.id]);if(!rows[0])throw new HttpError(404,'NOT_FOUND','Room not found.');res.json(fmt(rows[0]));
}));module.exports=router;