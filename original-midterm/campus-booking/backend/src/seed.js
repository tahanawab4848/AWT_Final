const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

async function migrate() {
  const candidates = [path.join(__dirname, '..', 'db', 'init.sql'), path.join(__dirname, '..', '..', 'db', 'init.sql')];
  const file = candidates.find(fs.existsSync);
  await pool.query(fs.readFileSync(file, 'utf8'));
}

async function seed() {
  const { rows } = await pool.query('SELECT count(*)::int n FROM users');
  const hasUsers=rows[0].n > 0;
  const demoHash=bcrypt.hashSync('pass1234',10);
  await pool.query("INSERT INTO users (name,email,password_hash,role) VALUES ('Exam Student','student1@cui.edu.pk',$1,'STUDENT'),('Exam Staff','staff1@cui.edu.pk',$1,'STAFF') ON CONFLICT(email) DO NOTHING",[demoHash]);
  if (hasUsers) return;
  const h = (p) => bcrypt.hashSync(p, 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES
     ('Admin User','admin@cui.edu.pk',$1,'ADMIN'),
     ('Library Staff','staff@cui.edu.pk',$2,'STAFF'),
     ('Demo Student','student@cui.edu.pk',$3,'STUDENT')`, [h('Admin@12345'), h('Staff@12345'), h('Student@12345')]);
  await pool.query(
    `INSERT INTO study_rooms (room_name, location, capacity, facilities) VALUES
     ('SR-101','Library, Floor 1',4,'["whiteboard","power outlets"]'),
     ('SR-102','Library, Floor 1',6,'["projector","whiteboard"]'),
     ('SR-201','Library, Floor 2',8,'["projector","video conferencing"]'),
     ('SR-202','Library, Floor 2',4,'["whiteboard","power outlets"]'),
     ('SR-301','Library, Floor 3',10,'["projector","conference table"]'),
     ('SR-302','Library, Floor 3',2,'["quiet study","power outlets"]'),
     ('SR-401','Learning Commons',6,'["monitor","whiteboard"]')`);
  console.log('[seed] created demo users and rooms');
}
module.exports = { migrate, seed };
