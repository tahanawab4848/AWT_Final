"use client";
import { useState, FormEvent } from "react";
import { signIn } from "next-auth/react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
 const [username, setUsername] = useState(""), [password, setPassword] = useState(""), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
 async function submit(e: FormEvent) {
   e.preventDefault(); setError(""); setBusy(true);
   try { const result = await signIn("credentials", { username, password, callbackUrl, redirect: false }); if (result?.ok && !result.error) window.location.assign(result.url || callbackUrl); else setError("Invalid username or password. Please try again."); }
   catch { setError("Unable to sign in right now. Please try again."); } finally { setBusy(false); }
 }
 return <form onSubmit={submit} className="form-stack"><label>Username<div className="input-icon"><UserRound size={18}/><input name="username" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required placeholder="Enter username"/></div></label><label>Password<div className="input-icon"><LockKeyhole size={18}/><input name="password" autoComplete="current-password" type={show ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Enter password"/><button className="icon-btn" type="button" aria-label={show ? "Hide password" : "Show password"} onClick={()=>setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>{error && <div className="notice error" role="alert">{error}</div>}<button className="btn btn-primary btn-lg w-full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<ArrowRight size={19}/></button><div className="demo-info"><b>Demo accounts</b><span>Student: student1 · Staff: staff1</span><span>Password: pass1234</span></div></form>;
}