import React from "react";import {createRoot} from "react-dom/client";import songs from "./songs.json";declare global {interface Window{Peer:any}}
"use client";
import {useEffect,useRef,useState} from "react"
type Song={id:number,title:string,artist:string,year:number,spot:string,clip:string}
type Game={room:string,rev:number,waiting:boolean,me:number,turn:number,finish:boolean,clip:string,lines:Song[][],last:null|{song:Song,ok:boolean,skip:boolean,who:number}}
function answer(s:Song){return <div className="song"><strong>{s.year}</strong><div>{s.title}<small>{s.artist}</small><a target="_blank" rel="noreferrer" href={"https://open.spotify.com/track/"+s.spot}>Spotify →</a></div></div>}
function Listen({url}:{url:string}){
 const ref=useRef<HTMLAudioElement>(null),[playing,play]=useState(false),[err,error]=useState(false)
 return <><audio ref={ref} src={url} preload="none" onPlaying={()=>play(true)} onPause={()=>play(false)} onError={()=>error(true)}/>
 <button className="red" onClick={()=>{const a=ref.current!;if(!a.paused)a.pause();else{if(err)a.load();error(false);a.play().catch(()=>error(true))}}}>{playing?"Ⅱ  Pause":err?"↻  Nochmal versuchen":"▶︎  Hörprobe starten"}</button>{err&&<p>Hörprobe nicht verfügbar. Prüfe deine Verbindung oder überspringe den Song.</p>}</>
}
export default function Home(){
 const [mode,set]=useState("home"),[code,C]=useState(""),[n,N]=useState(""),[s,S]=useState<Song|null>(null),[g,G]=useState<Game|null>(null),[msg,M]=useState(""),[show,H]=useState(false),[busy,B]=useState(false)
 const peer=useRef<any>(null),wire=useRef<any>(null),host=useRef<any>(null),session=useRef<any>(null),timer=useRef<any>(null)
 useEffect(()=>{
  const c=new URLSearchParams(location.search).get("room");let old:any=null
  try{old=JSON.parse(sessionStorage.getItem("record")||"null")}catch{}
  if(old&&Date.now()-old.t<108e5&&(!c||c===old.room)){C(old.room);set("online");start(old.create,old.room,old)}
  else if(c){C(c);set("online")}
  const wake=()=>{if(document.visibilityState==="visible")check(true)}
  const beat=setInterval(()=>check(false),3000)
  document.addEventListener("visibilitychange",wake);addEventListener("pageshow",wake);addEventListener("online",wake)
  return ()=>{clearInterval(beat);clearTimeout(timer.current);document.removeEventListener("visibilitychange",wake);removeEventListener("pageshow",wake);removeEventListener("online",wake);session.current=null;peer.current?.destroy()}
 },[])
 function stop(){let p=peer.current;clearTimeout(timer.current);session.current=null;peer.current=null;wire.current=null;host.current=null;try{sessionStorage.removeItem("record")}catch{}p?.destroy();B(false)}
 function quit(text:string){stop();set("online");G(null);M(text)}
 function save(){const v=session.current;if(v)try{sessionStorage.setItem("record",JSON.stringify({create:v.create,room:v.room,token:v.token,guest:v.guest,host:host.current,t:Date.now()}))}catch{}}
 // Beim Teilen wechselt das Handy die App und kappt Verbindungen. Raum behalten und neu verbinden.
 function check(now:boolean){
  const v=session.current,p=peer.current
  if(!v||!p)return
  if(v.create){if(p.destroyed)open(v);else if(p.disconnected)p.reconnect();return}
  if(wire.current?.open){
   if(Date.now()-v.seen>9000)return open(v)
   wire.current.send({action:"sync"})
  }else if(now&&Date.now()-v.tried>3000)open(v)
 }
 function start(create:boolean,room:string,old?:any){
  stop()
  if(!window.Peer)return M("Verbindungsmodul fehlt. Bitte neu laden.")
  const v={create,room,token:old?.token||Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,"0")).join(""),guest:old?.guest,ready:false,seen:0,tried:0,until:Date.now()+(create?30000:120000)}
  session.current=v;B(true)
  if(old?.host){host.current=old.host;set("room");sync()}
  open(v)
 }
 function open(v:any){
  clearTimeout(timer.current)
  const before=peer.current;peer.current=null;wire.current=null;before?.destroy()
  const address="record-35mm-duo-"+v.room
  const p=v.create?new window.Peer(address,{token:v.token}):new window.Peer();peer.current=p;v.tried=Date.now()
  const alive=()=>session.current===v&&peer.current===p
  const again=(wait=2000)=>{
   if(!alive())return
   clearTimeout(timer.current)
   if(!v.ready&&!host.current&&Date.now()>v.until)return quit("Raum nicht erreichbar. Prüft den Code und eure Verbindung.")
   if(!v.create)M(v.ready?"Verbindung unterbrochen. Wird wiederhergestellt …":"Raum wird gesucht …")
   timer.current=setTimeout(()=>{if(!alive())return;if(v.create&&!p.destroyed){if(p.disconnected)p.reconnect()}else open(v)},wait)
  }
  if(v.create){
   p.on("open",()=>{if(!alive())return;v.ready=true;B(false);if(host.current)sync();else reset(v.room);set("room")})
   p.on("error",()=>again());p.on("disconnected",()=>again())
   p.on("connection",(c:any)=>{
    c.on("open",()=>{
     if(!alive()||!host.current)return c.close()
     const key=c.metadata?.key,w=wire.current
     if(w?.open&&v.guest!==key){c.send({full:true});setTimeout(()=>c.close(),500);return}
     wire.current=c;w?.close();v.guest=key;host.current.waiting=false;M("");sync()
    })
    c.on("data",(m:any)=>{if(!alive()||wire.current!==c)return;if(m?.action==="sync")sync();else processMove(1,m)})
    const lost=()=>{if(alive()&&wire.current===c){wire.current=null;M("Gegenseite getrennt. Sie wird automatisch wieder verbunden.")}}
    c.on("close",lost);c.on("error",lost)
   })
   return
  }
  const lost=()=>{if(alive()&&!wire.current?.open)again()}
  p.on("open",()=>{
   if(!alive()||wire.current)return
   const c=p.connect(address,{reliable:true,metadata:{key:v.token}});wire.current=c
   c.on("open",()=>{v.seen=Date.now();c.send({action:"sync"})})
   c.on("data",(m:any)=>{
    if(!alive())return
    if(m?.full)return quit("Dieser Raum ist schon voll.")
    if(m?.room===v.room&&m.me===1){clearTimeout(timer.current);v.ready=true;v.seen=Date.now();G(m);set("room");B(false);M("");save();if(v.pending?.rev===m.rev)c.send(v.pending);else v.pending=null}
   })
   c.on("close",()=>again(500));c.on("error",()=>again())
  })
  p.on("error",lost);p.on("disconnected",lost)
  timer.current=setTimeout(()=>again(0),12000)
 }
 function back(){stop();set("home");M("");G(null);S(null);N("");C("");history.replaceState(null,"",location.pathname)}
 function sync(){
  const h=host.current
  const {deck,...state}=h
  const v={...state,clip:h.waiting||h.finish?null:deck[0]?.clip}
  G({...v,me:0});if(wire.current?.open)wire.current.send({...v,me:1});save()
 }
 function reset(room:string,waiting=true,rev=0){
  let deck=[...songs]
  for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  host.current={room,rev,turn:0,waiting,finish:false,last:null,lines:[[deck.pop()],[deck.pop()]],deck};sync()
 }
 function processMove(who:number,m:any){
  const h=host.current
  if(!m||!h||m.rev!==h.rev||h.waiting)return
  if(m.action==="again"&&h.finish)return reset(h.room,false,h.rev+1)
  if(h.finish||who!==h.turn||!["place","skip"].includes(m.action))return
  const l=h.lines[who],i=m.pos,skip=m.action==="skip"
  if(!skip&&(!Number.isInteger(i)||i<0||i>l.length))return
  const song=h.deck.shift(),y=song.year
  const ok=!skip&&(!i||l[i-1].year<=y)&&(i===l.length||l[i].year>=y)
  if(ok)l.splice(i,0,song)
  h.last={who,ok,skip,song};h.turn=1-who;h.rev++
  const [a,b]=h.lines.map((l:any)=>l.length)
  h.finish=!h.deck.length||(h.turn===0&&Math.max(a,b)>=10&&a!==b);sync()
 }
 function send(action:string,room=code,pos?:number){
  M("")
  if(action==="number"){if(!songs[Number(n)-1])return M("Gib eine Zahl von 1 bis 150 ein.");S(songs[Number(n)-1]);H(false);return}
  if(action==="new"||action==="join"){
   const create=action==="new"
   if(create)room=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x%32]).join("")
   start(create,room)
   return
  }
  const m={action,pos,rev:g?.rev}
  if(host.current)processMove(0,m);else if(session.current){session.current.pending=m;if(wire.current?.open)wire.current.send(m);else M("Verbindung unterbrochen. Dein Zug wird gleich gesendet.")}else M("Keine Verbindung.")
 }
 const mine=g?.me===g?.turn,line=g?.lines[g.me]||[],other=g?.lines[1-g.me]||[]
 const slot=(i:number)=><button disabled={busy} className="slot" onClick={()=>send("place",g!.room,i)}>＋ {i===0?"Davor":i===line.length?"Danach":"Hier einordnen"}</button>
 return <main><header><button onClick={back} className="brand">Record</button>{mode!=="home"?<button className="plain" onClick={back}>← Menü</button>:<small>STEREO　● 35 MM</small>}</header>
 {mode==="home"&&<>
 <div className="cover"><div className="vinyl"><i>Record</i></div><b>150<br/>SONGS</b></div>
 <h1>Wann war das?</h1>
 <button className="red" onClick={()=>set("online")}>Online zu zweit <span>→</span></button>
 <button onClick={()=>set("cards")}>Kartennummer eingeben <span>→</span></button>
 
 <details><summary>Wie geht’s?</summary><p>Ihr startet mit je einem Song. Hört abwechselnd eine Spotify-Hörprobe und tippt auf die richtige Lücke in eurer eigenen Zeitreihe. Gleiches Jahr? Beide Seiten zählen. Wer nach gleich vielen Zügen zuerst zehn Karten hat, gewinnt. Bei Gleichstand geht’s weiter.</p><p>Mit Papierkarten tippt ihr die Nummer von der QR-Seite ein. Hört zu, legt die Karte und dreht sie zur Kontrolle um.</p></details></>}
 {mode==="cards"&&<><small>02　/　MIT KARTEN</small><h1>Kartennummer</h1>
 <form onSubmit={e=>{e.preventDefault();send("number")}}><input autoFocus aria-label="Kartennummer" inputMode="numeric" placeholder="001" value={n} onChange={e=>{N(e.target.value.replace(/\D/g,"").slice(0,3));S(null);M("")}}/>
 {!s&&<button disabled={busy||!n} className="red">Karte laden</button>}</form>
 {!s?<p>Gib die Nummer 001 bis 150 neben dem QR-Code ein. Bei der ersten Auflage steht sie auf der Fotoseite neben REC.</p>:<>
 <Listen key={s.clip} url={s.clip}/>{show?answer(s):<button onClick={()=>H(true)}>Lösung zeigen</button>}
 <button className="plain" onClick={()=>{S(null);N("");document.querySelector("input")?.focus()}}>Nächste Karte →</button></>}</>}
 {mode==="online"&&<><small>01　/　ZWEI HANDYS</small><h1>Online zu zweit</h1>
 <button disabled={busy} className="red" onClick={()=>send("new")}>Raum erstellen <span>＋</span></button><p>Oder gib den sechsstelligen Raumcode ein. Lasst beide die Seite während des Spiels geöffnet.</p>
 <form onSubmit={e=>{e.preventDefault();send("join")}}><input aria-label="Raumcode" placeholder="ABC123" value={code} onChange={e=>C(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6))}/><button disabled={busy||code.length!==6}>Beitreten</button></form></>}
 {mode==="room"&&g&&(g.waiting?<><small>DEIN RAUMCODE</small><h1 className="code">{g.room}</h1><p>Warte auf die zweite Person. Teile den Code oder Link. Du kannst dafür kurz die App wechseln, der Raum bleibt bestehen.</p><button className="red" onClick={async()=>{let url=location.origin+location.pathname+"?room="+g.room;try{if(navigator.share)await navigator.share({title:"Record",url});else{await navigator.clipboard.writeText(url);M("Link kopiert")}}catch{}}}>Einladungslink teilen →</button></>:<>
 <small>RAUM {g.room}　 /　 DU {line.length} : {other.length} GEGENSEITE</small>
 <h1>{g.finish?(line.length===other.length?"Unentschieden":line.length>other.length?"Du gewinnst!":"Du verlierst"):mine?"Du bist dran":"Gegenseite am Zug"}</h1>
 {g.last&&<aside><small>{g.last.who===g.me?"DEIN ZUG":"GEGENSEITE"} · {g.last.skip?"ÜBERSPRUNGEN":g.last.ok?"RICHTIG":"DANEBEN"}</small>{answer(g.last.song)}</aside>}
 {g.finish?<button className="red" disabled={busy} onClick={()=>send("again",g.room)}>Revanche</button>:<Listen key={g.rev} url={g.clip}/>}
 <p>{mine&&!g.finish?"Wohin gehört der Song? Tippe auf die Lücke.":"Deine Zeitreihe"}</p>
 {mine&&!g.finish&&slot(0)}
 {line.map((s,i)=><div key={s.id}>{answer(s)}{mine&&!g.finish&&slot(i+1)}</div>)}
 {mine&&!g.finish&&<button className="plain" disabled={busy} onClick={()=>send("skip",g.room)}>Zug ohne Punkt überspringen</button>}
 <details><summary>Andere Zeitreihe ({other.length})</summary>{other.map(s=><div key={s.id}>{answer(s)}</div>)}</details></>)}
 {msg&&<p role="status">{msg}</p>}
 <footer>RECORD　 /　 HÖRPROBEN VON SPOTIFY</footer></main>
}

createRoot(document.getElementById("root")!).render(<Home/>);
