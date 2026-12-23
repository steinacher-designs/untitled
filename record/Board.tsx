import React,{useEffect,useLayoutEffect,useRef,useState} from "react";import photos from "./fotos.json"
export type Song={id:number,title:string,artist:string,year:number,spot:string,clip:string}
export type Chat={id:string,who:number,text:string,t:number}
export type Game={room:string,rev:number,names:string[],wins:number[],first:number,turn:number,round:number,phase:"place"|"reveal",slot:number|null,ok:boolean,waiting:boolean,finish:boolean,play:{on:boolean,start:number,pos:number},lines:Song[][],clip:string|null,shown:Song|null,me:number}
const GOAL=10,LENGTH=29.6
const photo=(s:Song)=>"fotos/"+String((photos as number[])[s.id-1]).padStart(2,"0")+".jpg"
const number=(s:Song)=>String(s.id).padStart(3,"0")

function Face({song}:{song:Song}){
 const l=song.title.length
 return <div className="face front"><img src={photo(song)} alt="" draggable={false}/><b>{song.year}</b><em>REC {number(song)}</em><p className={l>26?"long":l>15?"mid":""}><strong>{song.title}</strong><span>{song.artist}</span></p></div>
}
function Back({live}:{live?:boolean}){return <div className="face back"><b>Record</b><div className="disc"/><em className={live?"live":""}>REC</em></div>}
/* Dasselbe Element bleibt beim Aufdecken bestehen, damit sich die Karte wirklich umdreht. */
function Hidden({song,live}:{song:Song|null,live?:boolean}){
 const [up,U]=useState(false)
 useEffect(()=>{if(!song)return U(false);let b=0;const a=requestAnimationFrame(()=>{b=requestAnimationFrame(()=>U(true))});return ()=>{cancelAnimationFrame(a);cancelAnimationFrame(b)}},[song])
 return <div className="flip"><div className={"inner"+(up?" up":"")}><Back live={live}/>{song&&<Face song={song}/>}</div></div>
}

type LineProps={line:Song[],slot:number|null,dragging:boolean,from?:number|null,mine:boolean,active:boolean,phase:string,shown:Song|null,ok:boolean,out:boolean,live:boolean,zoom:(s:Song)=>void,pick?:(i:number)=>void,grab?:(e:React.PointerEvent)=>void,track?:React.RefObject<HTMLDivElement|null>}
function Line({line,slot,dragging,from,mine,active,phase,shown,ok,out,live,zoom,pick,grab,track}:LineProps){
 const own=useRef<HTMLDivElement>(null),ref=track||own,can=mine&&active&&phase==="place"
 // Die verdeckte oder zuletzt gelegte Karte im Blick behalten.
 useEffect(()=>{
  if(dragging)return
  const t=ref.current,gap=slot!==null?t?.querySelectorAll<HTMLElement>(".gap")[slot]:null
  if(!t||!gap)return
  const id=setTimeout(()=>{const a=gap.getBoundingClientRect(),b=t.getBoundingClientRect();if(a.left<b.left+20||a.right>b.right-20)t.scrollBy({left:a.left+a.width/2-b.left-b.width/2,behavior:"smooth"})},260)
  return ()=>clearTimeout(id)
 },[slot,dragging,phase])
 const gap=(i:number)=>{
  const here=slot===i,holds=here||(dragging&&from===i)
  return <div key={"g"+i+"-"+line.length} className={"gap"+(here?" open":"")+(can?" can":"")}>
   {can&&!here&&<button className="drop" aria-label={i===0?"Vor "+line[0].year+" legen":i===line.length?"Nach "+line[i-1].year+" legen":"Zwischen "+line[i-1].year+" und "+line[i].year+" legen"} onClick={()=>pick?.(i)}/>}
   {holds&&<div data-card="placed" className={"card"+(dragging?" gone":"")+(can?" grab":"")+(phase==="reveal"?(ok?" right":" wrong"):"")+(out?" out":"")} onPointerDown={can?grab:undefined}><Hidden song={phase==="reveal"?shown:null} live={live}/></div>}
  </div>
 }
 return <div className="track" ref={ref}><div className="row">{gap(0)}{line.map((s,i)=><React.Fragment key={s.id}><button className="card" onClick={()=>zoom(s)} aria-label={s.year+", "+s.title+", "+s.artist}><Face song={s}/></button>{gap(i+1)}</React.Fragment>)}</div></div>
}

function Player({audio,g,now,act}:{audio:React.RefObject<HTMLAudioElement|null>,g:Game,now:()=>number,act:(a:string,p?:number|null)=>void}){
 const [blocked,setBlocked]=useState(false),[bad,setBad]=useState(false),[at,setAt]=useState(0),live=useRef(g.play);live.current=g.play
 const run=useRef<any>(null),{on,start,pos}=g.play
 const goal=()=>(now()-live.current.start)/1000
 function apply(){
  const a=audio.current;if(!a||!g.clip)return
  clearTimeout(run.current)
  if(a.getAttribute("src")!==g.clip){a.src=g.clip;setBad(false)}
  if(!live.current.on){a.pause();return}
  const t=goal()
  if(t>=LENGTH){a.pause();return}
  if(t<-.02){run.current=setTimeout(apply,-t*1000);return}
  const jump=()=>{const x=goal();if(live.current.on&&x>=0&&x<LENGTH)try{a.currentTime=x}catch{}}
  if(a.readyState)jump();else a.addEventListener("loadedmetadata",jump,{once:true})
  a.play().then(()=>{setBlocked(false);let n=0;const trim=()=>{if(!live.current.on||a.paused||a.ended)return;const d=goal()-a.currentTime;if(Math.abs(d)>.07&&n<4){n++;try{a.currentTime=goal()+Math.min(.12,n*.03)}catch{}run.current=setTimeout(trim,450)}else run.current=setTimeout(()=>{n=0;trim()},4000)};run.current=setTimeout(trim,350)}).catch((e:any)=>{if(e?.name==="NotAllowedError")setBlocked(true)})
 }
 useEffect(()=>{apply();return ()=>clearTimeout(run.current)},[g.clip,on,Math.round(start/20),pos])
 useEffect(()=>{const a=audio.current;if(!a)return;const e=()=>{if(a.getAttribute("src")?.startsWith("https"))setBad(true)},k=()=>setBad(false),v=()=>{if(document.visibilityState==="visible")apply()};a.addEventListener("error",e);a.addEventListener("playing",k);document.addEventListener("visibilitychange",v);return ()=>{a.removeEventListener("error",e);a.removeEventListener("playing",k);document.removeEventListener("visibilitychange",v)}})
 useEffect(()=>{const i=setInterval(()=>setAt(live.current.on?Math.min(LENGTH,Math.max(0,goal())):Math.min(LENGTH,live.current.pos)),200);return ()=>clearInterval(i)},[])
 const over=at>=LENGTH,playing=on&&!over
 function press(){
  const a=audio.current
  if(bad&&a){setBad(false);a.load();return act("play",0)}
  if(playing&&blocked)return apply()
  if(playing)return act("pause")
  act("play",over?0:at)
 }
 return <><button className="listen" onClick={press} data-playing={playing&&!blocked}><span>{bad?"Nochmal versuchen":playing?blocked?"Mithören":"Pause":over?"Nochmal hören":at>0?"Weiter hören":"Song hören"}</span><time>0:{String(Math.floor(at)).padStart(2,"0")}</time><i style={{transform:"scaleX("+at/LENGTH+")"}}/></button>{bad&&<p className="hint">Hörprobe nicht verfügbar. Prüft die Verbindung oder überspringt den Song.</p>}</>
}

function Talk({g,chat,outbox,say,close}:{g:Game,chat:Chat[],outbox:Chat[],say:(t:string)=>void,close:()=>void}){
 const [text,T]=useState(""),end=useRef<HTMLDivElement>(null),field=useRef<HTMLInputElement>(null)
 const all=[...chat,...outbox]
 useEffect(()=>{const e=end.current;if(e)e.scrollTop=e.scrollHeight},[all.length])
 return <section className="talk" aria-label="Chat"><header><h2>Chat</h2><button onClick={close}>Schließen</button></header>
 <div className="lines" ref={end} role="log">{!all.length&&<p className="none">Noch keine Nachrichten. Schreib {g.names[1-g.me]} etwas.</p>}{all.map((m,i)=><div key={m.id} className={(m.who===g.me?"own":"")+(i>=chat.length?" unsent":"")}><small><b>{g.names[m.who]}</b> {i>=chat.length?"wird gesendet":new Date(m.t).toLocaleTimeString("de-AT",{hour:"2-digit",minute:"2-digit"})}</small><p>{m.text}</p></div>)}</div>
 <form onSubmit={e=>{e.preventDefault();if(text.trim())say(text.trim());T("");field.current?.focus()}}><input ref={field} aria-label="Nachricht" placeholder="Nachricht" maxLength={400} enterKeyHint="send" autoComplete="off" value={text} onChange={e=>T(e.target.value)}/><button disabled={!text.trim()}>Senden</button></form></section>
}

export function Board({g,act,say,chat,outbox,away,msg,leave,audio,now}:{g:Game,act:(a:string,p?:number|null)=>void,say:(t:string)=>void,chat:Chat[],outbox:Chat[],away:boolean,msg:string,leave:()=>void,audio:React.RefObject<HTMLAudioElement|null>,now:()=>number}){
 const me=g.me,you=1-me,mine=g.turn===me&&!g.finish,placing=mine&&g.phase==="place"
 const [local,setLocal]=useState<{rev:number,slot:number|null}>({rev:g.rev,slot:g.slot}),[drag,setDrag]=useState<{hover:number|null,from:number|null}|null>(null),[out,setOut]=useState(false),[told,setTold]=useState(false)
 const [open,setOpen]=useState(false),[zoom,setZoom]=useState<Song|null>(null)
 const [seen,setSeen]=useState(()=>{try{return Number(sessionStorage.getItem("record-seen-"+g.room))||0}catch{return 0}})
 const track=useRef<HTMLDivElement>(null),field=useRef<HTMLElement>(null),dock=useRef<HTMLDivElement>(null),ghost=useRef<HTMLDivElement>(null),root=useRef<HTMLDivElement>(null),latest=useRef(g);latest.current=g
 const slot=placing?(local.rev===g.rev?local.slot:g.slot):mine?g.slot:null
 const shownSlot=drag?drag.hover:slot
 const score=g.lines.map(l=>l.length-1),names=g.names
 const theirs=chat.filter(m=>m.who!==me).length,unread=open?0:Math.max(0,theirs-seen)

 useEffect(()=>{if(open&&theirs!==seen){setSeen(theirs);try{sessionStorage.setItem("record-seen-"+g.room,String(theirs))}catch{}}},[open,theirs])
 // Das Ergebnis erst nennen, wenn die Karte umgedreht ist.
 useEffect(()=>{setTold(false);if(g.phase!=="reveal")return;const t=setTimeout(()=>setTold(true),1000);return ()=>clearTimeout(t)},[g.phase,g.rev])
 useEffect(()=>{setOut(false);if(g.phase!=="reveal"||g.ok)return;const t=setTimeout(()=>setOut(true),3000);return ()=>clearTimeout(t)},[g.phase,g.rev])
 useEffect(()=>{const id=setTimeout(()=>new Set(photos as number[]).forEach(p=>{new Image().src="fotos/"+String(p).padStart(2,"0")+".jpg"}),600);return ()=>clearTimeout(id)},[])
 // iPhone: Chat über der Tastatur halten.
 useEffect(()=>{const v=window.visualViewport;if(!v)return;const f=()=>root.current?.style.setProperty("--kb",Math.max(0,innerHeight-v.height-v.offsetTop)+"px");f();v.addEventListener("resize",f);v.addEventListener("scroll",f);return ()=>{v.removeEventListener("resize",f);v.removeEventListener("scroll",f)}},[])
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==="Escape"){setZoom(null);setOpen(false)}};addEventListener("keydown",k);return ()=>removeEventListener("keydown",k)},[])

 function put(i:number|null){setLocal({rev:g.rev,slot:i});act("place",i)}
 const stopDrag=useRef<null|(()=>void)>(null)
 useEffect(()=>()=>stopDrag.current?.(),[])
 useEffect(()=>{if(!placing)stopDrag.current?.()},[placing,g.rev])
 function grab(e:React.PointerEvent){
  if(!placing||e.button||stopDrag.current)return
  e.preventDefault()
  const source=e.currentTarget as HTMLElement,r=source.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top,id=e.pointerId,x0=e.clientX,y0=e.clientY,rev=g.rev,line=g.lines[me],from=slot
  let x=x0,y=y0,moved=false,hover=from,raf=0,last=x0,tilt=0,done=false
  try{source.setPointerCapture(id)}catch{}
  const at=()=>{
   const t=track.current!,first=t.querySelector<HTMLElement>(".gap")!,f=field.current!.getBoundingClientRect()
   if(y-dy+r.height/2<f.top-30||y-dy+r.height/2>f.bottom+r.height*.2)return null
   const W=t.querySelector<HTMLElement>(".row>.card")!.offsetWidth,G=parseFloat(getComputedStyle(first).minWidth),left=first.getBoundingClientRect().left,cx=x-dx+r.width/2
   let n=0;line.forEach((_,k)=>{if(left+(k+1)*G+k*W+W/2+(hover!==null&&hover<=k?W+G:0)<cx)n=k+1});return n
  }
  const paint=()=>{
   raf=requestAnimationFrame(paint)
   const el=ghost.current,t=track.current;if(!moved||!el||!t)return
   tilt+=(Math.max(-9,Math.min(9,(x-last)*1.1))-tilt)*.18;last=x
   el.style.transform="translate3d("+(x-dx)+"px,"+(y-dy)+"px,0) rotate("+tilt.toFixed(2)+"deg) scale(1.05)"
   const b=t.getBoundingClientRect(),over=y>b.top-60&&y<b.bottom+30
   if(over&&x<b.left+54)t.scrollLeft-=7;else if(over&&x>b.right-54)t.scrollLeft+=7
   const h=at();if(h!==hover){hover=h;setDrag({hover,from});act("place",hover)}
  }
  const move=(ev:PointerEvent)=>{if(ev.pointerId!==id)return;x=ev.clientX;y=ev.clientY;if(!moved&&Math.hypot(x-x0,y-y0)>6){moved=true;setDrag({hover,from})}}
  const clean=()=>{done=true;cancelAnimationFrame(raf);removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);stopDrag.current=null;setDrag(null)}
  const up=(ev:PointerEvent)=>{
   if(ev.pointerId!==id||done)return
   if(!moved)return clean()
   cancelAnimationFrame(raf);removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",up)
   const target=hover===null?dock.current:track.current?.querySelectorAll<HTMLElement>(".gap")[hover]?.querySelector<HTMLElement>("[data-card]"),el=ghost.current
   if(target&&el){const q=target.getBoundingClientRect();el.style.transition="transform .2s cubic-bezier(.2,.8,.3,1)";el.style.transform="translate3d("+q.left+"px,"+q.top+"px,0)"}
   setLocal({rev,slot:hover});act("place",hover);setTimeout(()=>{if(!done)clean()},200)
  }
  addEventListener("pointermove",move);addEventListener("pointerup",up);addEventListener("pointercancel",up)
  stopDrag.current=clean;raf=requestAnimationFrame(paint)
 }
 const dockSong=g.phase==="reveal"&&g.slot===null?g.shown:null
 const dockFull=!g.finish&&(mine?(drag?drag.from===null:slot===null):g.slot===null)
 const lead=score[me]===score[you]?"Unentschieden":score[me]>score[you]?"Du gewinnst":names[you]+" gewinnt"
 const head=g.finish?lead:g.phase==="reveal"&&told?(g.slot===null?"Übersprungen":g.ok?"Richtig":"Falsch"):mine?"Du bist dran":names[you]+" ist dran"
 const seat=(p:number)=><div className="seat"><h2>{names[p]}{p===you&&away&&<small>nicht verbunden</small>}</h2><div className="score" aria-label={names[p]+": "+score[p]+" von "+GOAL+" Karten"}><b key={score[p]}>{score[p]}</b><span>/{GOAL}</span></div></div>
 const common={phase:g.phase,shown:g.shown,ok:g.ok,out,live:g.play.on,zoom:setZoom}
 return <div className="board" ref={root} data-turn={g.finish?"none":mine?"me":"you"}>
  <header className="bar"><span className="logo">Record</span><div><button onClick={()=>setOpen(!open)} aria-expanded={open}>Chat{unread>0&&<b aria-label={unread+" ungelesen"}>{unread}</b>}</button><button onClick={leave}>Menü</button></div></header>
  <section className={"side you"+(!mine&&!g.finish?" lit":"")}>{seat(you)}<Line {...common} line={g.lines[you]} slot={!mine?g.slot:null} dragging={false} mine={false} active={!mine}/></section>
  <section className={"side me"+(mine?" lit":"")} ref={field}>{seat(me)}<Line {...common} line={g.lines[me]} slot={shownSlot} dragging={!!drag} from={drag?.from} mine active={mine} pick={put} grab={grab} track={track}/></section>
  <section className="dock">
   {g.finish?<div className="result"><h1 aria-live="polite">{head}</h1><p>{score[me]} zu {score[you]} Karten. Nach Spielen steht es {g.wins[me]} zu {g.wins[you]}.</p><button className="go" onClick={()=>act("again")}>Revanche</button></div>:<>
   <div className="pile" ref={dock}>{dockFull&&<div key={g.round} className={"card deal"+(placing?" grab":"")+(drag?" gone":"")+(dockSong&&out?" out":"")} onPointerDown={placing?grab:undefined}><Hidden song={dockSong} live={g.play.on}/></div>}</div>
   <div className="desk"><h1 aria-live="polite" data-tone={told&&g.phase==="reveal"&&g.slot!==null?(g.ok?"right":"wrong"):""}>{head}</h1>
   {g.phase==="reveal"&&g.shown?<p className="solution" data-told={told}><strong>{g.shown.title}</strong>{g.shown.artist}, {g.shown.year}</p>:
   <><Player audio={audio} g={g} now={now} act={act}/>
   {mine?slot!==null||drag?<button className="go" disabled={!!drag||slot===null} onClick={()=>act("reveal",slot)}>Aufdecken</button>:<p className="hint">Zieh die Karte in deine Reihe oder tipp auf ein Plus. <button onClick={()=>act("skip")}>Überspringen</button></p>:<p className="hint">{g.slot===null?names[you]+" hört zu.":names[you]+" legt die Karte."}</p>}</>}
   </div></>}
  </section>
  {g.phase==="reveal"&&g.shown&&<Keep audio={audio} g={g}/>}
  {drag&&<div className="ghost card" ref={ghost}><Back live={g.play.on}/></div>}
  {msg&&<p className="note" role="status">{msg}</p>}
  {zoom&&<button className="zoom" onClick={()=>setZoom(null)} aria-label="Karte schließen"><span className="card"><Face song={zoom}/></span></button>}
  {open&&<Talk g={g} chat={chat} outbox={outbox} say={say} close={()=>setOpen(false)}/>}
 </div>
}
/* Während des Aufdeckens läuft der Song weiter und stoppt erst mit der nächsten Karte. */
function Keep({audio,g}:{audio:React.RefObject<HTMLAudioElement|null>,g:Game}){useLayoutEffect(()=>()=>{audio.current?.pause()},[g.clip]);return null}
