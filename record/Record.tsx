import React,{useEffect,useRef,useState} from "react";import {createRoot} from "react-dom/client";import songs from "./songs.json";import {Board} from "./Board";import type {Song,Game,Chat} from "./Board"
declare global {interface Window{Peer:any}}
const GOAL=10,SHOW=4200,STORE="record2"
const letters=(x:string)=>x.replace(/\s+/g," ").trim().slice(0,14)
const random=(n:number)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),(x:any)=>x.toString(16).padStart(2,"0")).join("")
// Kurze Stille: Ein Tipp schaltet damit auf dem iPhone die spätere automatische Wiedergabe frei.
const SILENCE="data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=="
function answer(s:Song){return <div className="song"><strong>{s.year}</strong><div>{s.title}<small>{s.artist}</small><a target="_blank" rel="noreferrer" href={"https://open.spotify.com/track/"+s.spot}>Spotify →</a></div></div>}
function Listen({url}:{url:string}){
 const ref=useRef<HTMLAudioElement>(null),[playing,play]=useState(false),[err,error]=useState(false)
 return <><audio ref={ref} src={url} preload="none" onPlaying={()=>play(true)} onPause={()=>play(false)} onError={()=>error(true)}/>
 <button className="red" onClick={()=>{const a=ref.current!;if(!a.paused)a.pause();else{if(err)a.load();error(false);a.play().catch(()=>error(true))}}}>{playing?"Ⅱ  Pause":err?"↻  Nochmal versuchen":"▶︎  Hörprobe starten"}</button>{err&&<p>Hörprobe nicht verfügbar. Prüfe deine Verbindung oder überspringe den Song.</p>}</>
}
export default function Home(){
 const [mode,set]=useState("home"),[code,C]=useState(""),[n,N]=useState(""),[s,S]=useState<Song|null>(null),[g,G]=useState<Game|null>(null),[msg,M]=useState(""),[show,H]=useState(false),[busy,B]=useState(false)
 const [name,setName]=useState(()=>{try{return localStorage.getItem("record-name")||""}catch{return ""}}),[chat,setChat]=useState<Chat[]>([]),[waitingChat,setWaiting]=useState<Chat[]>([]),[away,A]=useState(false)
 const peer=useRef<any>(null),wire=useRef<any>(null),host=useRef<any>(null),session=useRef<any>(null),timer=useRef<any>(null),turnTimer=useRef<any>(null)
 const talk=useRef<Chat[]>([]),outbox=useRef<Chat[]>([]),clock=useRef({offset:0,rtt:1e9}),audio=useRef<HTMLAudioElement>(null),me=useRef(name)
 me.current=letters(name)
 useEffect(()=>{
  const c=new URLSearchParams(location.search).get("room")?.toUpperCase().slice(0,6);let old:any=null
  try{old=JSON.parse(sessionStorage.getItem(STORE)||"null")}catch{}
  if(old&&Date.now()-old.t<108e5&&(!c||c===old.room)){C(old.room);set("online");start(old.create,old.room,old)}
  else if(c){C(c);set("online")}
  const wake=()=>{if(document.visibilityState==="visible")check(true)}
  const beat=setInterval(()=>check(false),3000)
  document.addEventListener("visibilitychange",wake);addEventListener("pageshow",wake);addEventListener("online",wake)
  return ()=>{clearInterval(beat);clearTimeout(timer.current);clearTimeout(turnTimer.current);document.removeEventListener("visibilitychange",wake);removeEventListener("pageshow",wake);removeEventListener("online",wake);session.current=null;peer.current?.destroy()}
 },[])
 // Bildschirm während der Partie anlassen, sonst trennt das Handy die Verbindung.
 useEffect(()=>{
  if(mode!=="room")return
  let lock:any=null
  const ask=()=>{if(document.visibilityState==="visible")(navigator as any).wakeLock?.request("screen").then((l:any)=>{lock=l}).catch(()=>{})}
  ask();document.addEventListener("visibilitychange",ask)
  return ()=>{document.removeEventListener("visibilitychange",ask);lock?.release?.().catch(()=>{})}
 },[mode])
 function stop(){
  let p=peer.current;clearTimeout(timer.current);clearTimeout(turnTimer.current);session.current=null;peer.current=null;wire.current=null;host.current=null
  talk.current=[];outbox.current=[];setChat([]);setWaiting([]);A(false);clock.current={offset:0,rtt:1e9}
  audio.current?.pause();try{sessionStorage.removeItem(STORE)}catch{}
  p?.destroy();B(false)
 }
 function quit(text:string){stop();set("online");G(null);M(text)}
 function save(){const v=session.current;if(v)try{sessionStorage.setItem(STORE,JSON.stringify({create:v.create,room:v.room,token:v.token,guest:v.guest,host:host.current,chat:talk.current,outbox:outbox.current,t:Date.now()}))}catch{}}
 // Beim Teilen wechselt das Handy die App und kappt Verbindungen. Raum behalten und neu verbinden.
 function check(now:boolean){
  const v=session.current,p=peer.current
  if(!v||!p)return
  if(v.create){
   if(host.current?.phase==="reveal"&&Date.now()>=host.current.until)advance()
   if(wire.current&&v.heard&&!host.current?.waiting)A(Date.now()-v.heard>10000)
   if(p.destroyed)open(v);else if(p.disconnected)p.reconnect()
   return
  }
  if(wire.current?.open){
   if(Date.now()-v.seen>9000){if(!now)return open(v);v.seen=Date.now()-5500}
   wire.current.send({action:"sync",t0:Date.now(),chatN:talk.current.length})
  }else if(now&&Date.now()-v.tried>3000)open(v)
 }
 function start(create:boolean,room:string,old?:any){
  stop()
  if(!window.Peer)return M("Verbindungsmodul fehlt. Bitte neu laden.")
  const v={create,room,token:old?.token||random(12),guest:old?.guest,ready:false,seen:0,heard:0,tried:0,until:Date.now()+(create?30000:120000)}
  session.current=v;B(true)
  talk.current=old?.chat||[];outbox.current=old?.outbox||[];setChat(talk.current);setWaiting(outbox.current)
  if(old?.host){host.current=old.host;if(!old.host.waiting)A(true);set("room");sync();if(host.current.phase==="reveal")later()}
  open(v)
 }
 function open(v:any){
  clearTimeout(timer.current)
  const before=peer.current;peer.current=null;wire.current=null;before?.destroy()
  const address="record-35mm-v2-"+v.room
  const p=v.create?new window.Peer(address,{token:v.token}):new window.Peer();peer.current=p;v.tried=Date.now()
  const alive=()=>session.current===v&&peer.current===p
  const again=(wait=2000)=>{
   if(!alive())return
   clearTimeout(timer.current)
   if(!v.ready&&!host.current&&Date.now()>v.until)return quit("Raum nicht erreichbar. Prüft den Code und eure Verbindung.")
   if(!v.create){if(v.ready)A(true);else M("Raum wird gesucht …")}
   timer.current=setTimeout(()=>{if(!alive())return;if(v.create&&!p.destroyed){if(p.disconnected)p.reconnect()}else open(v)},wait)
  }
  if(v.create){
   p.on("open",()=>{if(!alive())return;v.ready=true;B(false);if(host.current)sync();else reset(v.room,true,0,[me.current||"Spieler 1","Spieler 2"]);set("room")})
   p.on("error",()=>again());p.on("disconnected",()=>again())
   p.on("connection",(c:any)=>{
    c.on("open",()=>{
     if(!alive()||!host.current)return c.close()
     const key=c.metadata?.key,w=wire.current,h=host.current
     if(w?.open&&v.guest!==key){c.send({full:true});setTimeout(()=>c.close(),500);return}
     wire.current=c;w?.close();v.guest=key;v.heard=Date.now();A(false);M("")
     const wanted=letters(String(c.metadata?.name||""))||"Spieler 2";h.names[1]=wanted===h.names[0]?wanted.slice(0,12)+" 2":wanted
     if(h.waiting){h.waiting=false;h.play={on:true,start:Date.now()+1500,pos:0}}
     c.send({chat:talk.current,from:0});sync()
    })
    c.on("data",(m:any)=>{
     if(!alive()||wire.current!==c||!m)return
     v.heard=Date.now();A(false)
     if(m.action==="sync"){if(Number.isInteger(m.chatN)&&m.chatN!==talk.current.length)c.send({chat:talk.current,from:0});sync(m.t0)}
     else if(m.action==="bye"){wire.current=null;v.guest=null;c.close();A(true);M(host.current.names[1]+" hat das Spiel verlassen. Mit dem Raumcode "+v.room+" geht es weiter.")}
     else processMove(1,m)
    })
    const lost=()=>{if(alive()&&wire.current===c){wire.current=null;A(true)}}
    c.on("close",lost);c.on("error",lost)
   })
   return
  }
  const lost=()=>{if(alive()&&!wire.current?.open)again()}
  p.on("open",()=>{
   if(!alive()||wire.current)return
   const c=p.connect(address,{reliable:true,metadata:{key:v.token,name:me.current}});wire.current=c
   let first=true
   c.on("open",()=>{v.seen=Date.now();c.send({action:"sync",t0:Date.now()})})
   c.on("data",(m:any)=>{
    if(!alive()||!m)return
    if(m.full)return quit("Dieser Raum ist schon voll.")
    if(m.bye)return quit("Die andere Person hat das Spiel beendet.")
    v.seen=Date.now()
    if(Array.isArray(m.chat)){
     talk.current=[...talk.current.slice(0,m.from),...m.chat];setChat(talk.current)
     outbox.current=outbox.current.filter(o=>!talk.current.some(t=>t.id===o.id));setWaiting(outbox.current);save();return
    }
    if(m.room!==v.room||m.me!==1)return
    if(m.t0){const rtt=Date.now()-m.t0,k=clock.current;if(rtt<=k.rtt*1.15+4)clock.current={rtt,offset:m.now-(m.t0+Date.now())/2};else k.rtt*=1.05}
    clearTimeout(timer.current);v.ready=true;G(m);set("room");B(false);A(false);M("");save()
    if(first){first=false;outbox.current.forEach(o=>c.send({action:"chat",id:o.id,text:o.text,t:o.t}))}
    const q=v.pending
    if(q){if(q.rev!==m.rev||(q.action==="place"&&q.pos===m.slot))v.pending=null;else if(Date.now()-q.sent>1500){q.sent=Date.now();c.send(q)}}
   })
   c.on("close",()=>again(500));c.on("error",()=>again())
  })
  p.on("error",lost);p.on("disconnected",lost)
  timer.current=setTimeout(()=>again(0),16000)
 }
 function back(){
  if(g&&!g.waiting&&!g.finish&&!confirm("Spiel verlassen? Der Spielstand geht verloren."))return
  const c=wire.current
  if(c?.open){c.send(host.current?{bye:true}:{action:"bye"});wire.current=null;const p=peer.current;peer.current=null;setTimeout(()=>p?.destroy(),400)}
  stop();set("home");M("");G(null);S(null);N("");C("");history.replaceState(null,"",location.pathname)
 }
 function sync(t0?:number){
  const h=host.current
  if(!h)return
  const {deck,...state}=h
  const v={...state,clip:h.waiting||h.finish?null:deck[0]?.clip,shown:h.phase==="reveal"?deck[0]:null,now:Date.now(),chatN:talk.current.length}
  G({...v,me:0});if(wire.current?.open)wire.current.send({...v,me:1,t0});save()
 }
 function reset(room:string,waiting:boolean,rev:number,names:string[],wins=[0,0],first=0){
  let deck=[...songs]
  for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  host.current={room,rev,names,wins,first,turn:first,round:0,phase:"place",slot:null,until:0,ok:false,waiting,finish:false,play:{on:!waiting,start:Date.now()+1500,pos:0},lines:[[deck.pop()],[deck.pop()]],deck};sync()
 }
 function later(){clearTimeout(turnTimer.current);turnTimer.current=setTimeout(advance,Math.max(50,host.current.until-Date.now()))}
 function advance(){
  const h=host.current
  if(!h||h.phase!=="reveal"||Date.now()<h.until-20)return
  const song=h.deck.shift()
  if(h.ok)h.lines[h.turn].splice(h.slot,0,song)
  h.phase="place";h.slot=null;h.ok=false;h.turn=1-h.turn;h.round++;h.rev++
  const [a,b]=h.lines.map((l:any)=>l.length-1)
  // Gewertet wird erst, wenn beide gleich oft dran waren. Die Startkarte zählt nicht.
  h.finish=h.turn===h.first&&(!h.deck.length||(Math.max(a,b)>=GOAL&&a!==b))
  if(h.finish&&a!==b)h.wins[a>b?0:1]++
  h.play={on:!h.finish,start:Date.now()+900,pos:0};sync()
 }
 function processMove(who:number,m:any){
  const h=host.current,now=Date.now()
  if(!m||!h)return
  if(m.action==="chat"){
   const text=String(m.text||"").trim().slice(0,400)
   if(!text||talk.current.some(t=>t.id===m.id))return
   const item={id:String(m.id),who,text,t:Math.abs(now-m.t)<36e5?m.t:now}
   talk.current=[...talk.current,item].slice(-200);setChat(talk.current)
   if(wire.current?.open)wire.current.send(talk.current.length<200?{chat:[item],from:talk.current.length-1}:{chat:talk.current,from:0})
   return save()
  }
  if(m.rev!==h.rev||h.waiting)return
  if(m.action==="again"&&h.finish)return reset(h.room,false,h.rev+1,h.names,h.wins,1-h.first)
  if(h.finish)return
  if(m.action==="play"){const pos=Number(m.pos)||0;h.play={on:true,start:now+450-pos*1000,pos};return sync()}
  if(m.action==="pause"){h.play={on:false,start:0,pos:Math.max(0,(now-h.play.start)/1000)};return sync()}
  if(who!==h.turn||h.phase!=="place")return
  const l=h.lines[who],i=m.pos,valid=Number.isInteger(i)&&i>=0&&i<=l.length
  if(m.action==="place"){h.slot=valid?i:null;return sync()}
  if(m.action==="reveal"&&valid){const y=h.deck[0].year;h.slot=i;h.ok=(!i||l[i-1].year<=y)&&(i===l.length||l[i].year>=y)}
  else if(m.action==="skip"){h.slot=null;h.ok=false}
  else return
  h.phase="reveal";h.until=now+SHOW;h.rev++;sync();later()
 }
 function act(action:string,pos?:number|null){
  const m:any={action,pos,rev:g?.rev,sent:Date.now()},v=session.current
  if(host.current)return processMove(0,m)
  if(!v)return
  if(["place","reveal","skip","again"].includes(action))v.pending=m
  if(wire.current?.open)wire.current.send(m)
 }
 function say(text:string){
  const m={action:"chat",id:random(6),text,t:Date.now()}
  if(host.current)return processMove(0,m)
  outbox.current=[...outbox.current,{id:m.id,who:1,text,t:m.t}];setWaiting(outbox.current);save()
  if(wire.current?.open)wire.current.send(m)
 }
 function send(action:string,room=code){
  M("")
  if(action==="number"){if(!songs[Number(n)-1])return M("Gib eine Zahl von 1 bis 150 ein.");S(songs[Number(n)-1]);H(false);return}
  const a=audio.current;if(a){a.src=SILENCE;a.play().catch(()=>{})}
  try{localStorage.setItem("record-name",letters(name))}catch{}
  const create=action==="new"
  if(create)room=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x%32]).join("")
  start(create,room)
 }
 async function invite(){
  const url=location.origin+location.pathname+"?room="+g!.room
  try{if(navigator.share)await navigator.share({title:"Record",text:"Spiel mit mir Record. Raumcode "+g!.room,url});else{await navigator.clipboard.writeText(url);M("Link kopiert")}}catch{}
 }
 const sound=<audio ref={audio} preload="auto" playsInline/>
 if(mode==="room"&&g&&!g.waiting)return <>{sound}<Board g={g} act={act} say={say} chat={chat} outbox={waitingChat} away={away} msg={msg} leave={back} audio={audio} now={()=>Date.now()+clock.current.offset}/></>
 return <>{sound}<main><header><button onClick={back} className="brand">Record</button>{mode!=="home"?<button className="plain" onClick={back}>Menü</button>:<small>STEREO　● 35 MM</small>}</header>
 {mode==="home"&&<>
 <div className="cover"><div className="vinyl"><i>Record</i></div><b>150<br/>SONGS</b></div>
 <h1>Wann war das?</h1>
 <button className="red" onClick={()=>set("online")}>Online zu zweit</button>
 <button onClick={()=>set("cards")}>Kartennummer eingeben</button>
 <details><summary>Wie geht’s?</summary><p>Ihr startet mit je einer Karte und seid abwechselnd dran. Hört den Song, zieht die verdeckte Karte an die richtige Stelle eurer Zeitreihe und deckt sie auf. Stimmt die Stelle, bleibt sie liegen. Gleiches Jahr? Beide Seiten zählen.</p><p>Wer zuerst zehn Karten richtig eingeordnet hat, gewinnt, sobald beide gleich oft dran waren. Bei Gleichstand geht’s weiter. Die Startkarte zählt nicht mit.</p><p>Mit Papierkarten tippt ihr die Nummer von der QR-Seite ein. Hört zu, legt die Karte und dreht sie zur Kontrolle um.</p></details></>}
 {mode==="cards"&&<><small>02　/　MIT KARTEN</small><h1>Kartennummer</h1>
 <form onSubmit={e=>{e.preventDefault();send("number")}}><input autoFocus aria-label="Kartennummer" inputMode="numeric" placeholder="001" value={n} onChange={e=>{N(e.target.value.replace(/\D/g,"").slice(0,3));S(null);M("")}}/>
 {!s&&<button disabled={busy||!n} className="red">Karte laden</button>}</form>
 {!s?<p>Gib die Nummer 001 bis 150 neben dem QR-Code ein. Bei der ersten Auflage steht sie auf der Fotoseite neben REC.</p>:<>
 <Listen key={s.clip} url={s.clip}/>{show?answer(s):<button onClick={()=>H(true)}>Lösung zeigen</button>}
 <button className="plain" onClick={()=>{S(null);N("");document.querySelector("input")?.focus()}}>Nächste Karte →</button></>}</>}
 {mode==="online"&&<><h1>Online zu zweit</h1>
 <label>Dein Name<input className="text" maxLength={14} autoComplete="nickname" placeholder="Name" value={name} onChange={e=>setName(e.target.value)}/></label>
 <button disabled={busy} className="red" onClick={()=>send("new")}>Raum erstellen</button>
 <form onSubmit={e=>{e.preventDefault();send("join")}}><label>Oder mit Raumcode beitreten<input aria-label="Raumcode" autoCapitalize="characters" autoComplete="off" placeholder="ABC123" value={code} onChange={e=>C(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6))}/></label><button disabled={busy||code.length!==6}>Beitreten</button></form></>}
 {mode==="room"&&g?.waiting&&<><p className="lead">Dein Raumcode</p><h1 className="code">{g.room}</h1><p>Schick den Link an die zweite Person. Du kannst dafür kurz die App wechseln, der Raum bleibt bestehen. Das Spiel startet, sobald ihr beide da seid.</p><button className="red" onClick={invite}>Einladungslink teilen</button></>}
 {msg&&<p role="status">{msg}</p>}
 <footer>RECORD　 /　 HÖRPROBEN VON SPOTIFY</footer></main></>
}
createRoot(document.getElementById("root")!).render(<Home/>);
