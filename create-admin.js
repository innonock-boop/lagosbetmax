require("dotenv").config();
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const dir = path.join(__dirname,"..","data"); fs.mkdirSync(dir,{recursive:true});
const db = new Database(path.join(dir,"lagosbetmax.sqlite"));
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 14) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (minimum 14 characters) in .env first."); process.exit(1);
}
const hash = bcrypt.hashSync(password,12);
db.prepare(`INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')
 ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash, role='admin', active=1`)
 .run("LagosBetMax Admin Mkuu",email.toLowerCase(),hash);
console.log(`Admin Mkuu account ready: ${email}`);
