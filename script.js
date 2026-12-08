(() => {
  // A fresh storage key ensures the final preview opens without any earlier test messages.
  const KEY = "bites-bakery-guestbook-v6";
  const PAGE_SIZE = 3;
  let entries = load();
  let page = 1, archive = false;
  const $ = id => document.getElementById(id);
  const list = $("entries"), pagination = $("pagination");
  function load(){ try { const x=JSON.parse(localStorage.getItem(KEY)); return Array.isArray(x)?x:[]; } catch { return []; } }
  function save(){ try { localStorage.setItem(KEY,JSON.stringify(entries)); } catch {} }
  function dateLabel(value){ return new Intl.DateTimeFormat(undefined,{year:"numeric",month:"short",day:"2-digit"}).format(new Date(value)).toUpperCase(); }
  function sorted(){ const mode=$("sort").value; return [...entries].sort((a,b)=>mode==="oldest"?new Date(a.date)-new Date(b.date):mode==="kudos"?b.kudos-a.kudos:new Date(b.date)-new Date(a.date)); }
  function render(){
    const all=sorted(), totalPages=Math.max(1,Math.ceil(all.length/PAGE_SIZE));
    page=Math.min(page,totalPages);
    const visible=archive?all.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE):all.slice(0,PAGE_SIZE);
    $("entry-count").textContent="Access the records here.";
    $("received-count").textContent=String(entries.length).padStart(2,"0");
    $("empty-state").hidden=visible.length!==0;
    list.innerHTML="";
    visible.forEach((e,i)=>{
      const card=document.createElement("article"); card.className="entry";
      const top=document.createElement("div"); top.className="entry-top";
      const id=document.createElement("span"); id.className="entry-id"; id.textContent="TRANSMISSION No. "+String(e.id).padStart(4,"0");
      const date=document.createElement("span"); date.className="entry-date"; date.textContent=dateLabel(e.date);
      top.append(id,date); card.append(top);
      if(e.subject){const subject=document.createElement("h3");subject.className="entry-subject";subject.textContent=e.subject;card.append(subject);}
      const msg=document.createElement("p");msg.className="entry-message";msg.textContent=e.message;card.append(msg);
      const bottom=document.createElement("div");bottom.className="entry-bottom";
      const sig=document.createElement("span");sig.className="signature";sig.textContent="— "+e.name;
      const controls=document.createElement("div");controls.style.display="flex";controls.style.alignItems="center";controls.style.gap="10px";
      const received=document.createElement("span");received.className="received";received.textContent="RECEIVED";
      const kudos=document.createElement("button");kudos.type="button";kudos.className="kudos";kudos.setAttribute("aria-label","Give kudos to "+e.name);
      kudos.innerHTML='<span class="heart">♡</span><span>KUDOS</span><span>'+e.kudos+'</span>';
      kudos.addEventListener("click",()=>{
        e.kudos+=1;
        save();
        kudos.innerHTML='<span class="heart" aria-hidden="true">♡</span><span>KUDOS</span><span>'+e.kudos+'</span>';
        kudos.classList.remove("liked");
        kudos.setAttribute("aria-label","Give kudos to "+e.name+". Total: "+e.kudos);
      });
      controls.append(received,kudos);bottom.append(sig,controls);card.append(bottom);
      list.append(card);
    });
    pagination.innerHTML="";
    if(archive && totalPages>1){
      const prev=document.createElement("button");prev.textContent="←";prev.disabled=page===1;prev.setAttribute("aria-label","Previous page");prev.onclick=()=>{page--;render();};pagination.append(prev);
      for(let n=1;n<=totalPages;n++){const b=document.createElement("button");b.textContent=String(n).padStart(2,"0");b.className=n===page?"active":"";b.setAttribute("aria-label","Page "+n);b.onclick=()=>{page=n;render();};pagination.append(b);}
      const next=document.createElement("button");next.textContent="→";next.disabled=page===totalPages;next.setAttribute("aria-label","Next page");next.onclick=()=>{page++;render();};pagination.append(next);
    } else if(archive && totalPages===1) {
      const p=document.createElement("span");p.className="entry-date";p.textContent="01 — 01";pagination.append(p);
    }
    $("archive-toggle").textContent=archive?"CLOSE ARCHIVE ↙":"VIEW ARCHIVE ↗";
  }
  $("archive-toggle").addEventListener("click",()=>{archive=!archive;page=1;render();});
  $("sort").addEventListener("change",()=>{page=1;render();});
  $("message").addEventListener("input",e=>$("char-count").textContent=e.target.value.length+" / 600");
  let toastTimer;
  function toast(message){
    const t=$("toast");
    t.textContent=message;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>t.classList.remove("show"),2600);
  }
  function playPing(){
    try {
      const AudioCtx=window.AudioContext||window.webkitAudioContext;
      if(!AudioCtx) return;
      const ctx=new AudioCtx();
      const oscillator=ctx.createOscillator();
      const gain=ctx.createGain();
      oscillator.type="sine";
      oscillator.frequency.setValueAtTime(880,ctx.currentTime);
      gain.gain.setValueAtTime(0.0001,ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.028,ctx.currentTime+0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.22);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime+0.23);
      oscillator.onended=()=>ctx.close();
    } catch {}
  }
  let formStartedAt=null;
  let lastSubmissionAt=0;
  $("letter-form").addEventListener("input",()=>{if(formStartedAt===null)formStartedAt=Date.now();});
  $("letter-form").addEventListener("submit",e=>{
    e.preventDefault();
    const name=$("sender").value.trim(), subject=$("subject").value.trim(), message=$("message").value.trim();
    const honeypot=$("website");
    // Lightweight client-side bot friction for this local prototype only.
    if(honeypot && honeypot.value.trim()) return;
    if(formStartedAt===null || Date.now()-formStartedAt<1200){toast("PLEASE TAKE A MOMENT BEFORE TRANSMITTING");return;}
    if(Date.now()-lastSubmissionAt<20000){toast("PLEASE WAIT BEFORE SENDING ANOTHER MESSAGE");return;}
    if(!name||!message){toast("PLEASE COMPLETE THE REQUIRED FIELDS");return;}
    lastSubmissionAt=Date.now();
    if(name.length>32 || subject.length>48 || message.length>600){toast("PLEASE SHORTEN YOUR MESSAGE");return;}
    const nextId=Math.max(0,...entries.map(x=>Number(x.id)||0))+1;
    entries.unshift({id:nextId,name,subject,message,date:new Date().toISOString(),kudos:0,liked:false});
    save();archive=false;page=1;$("sort").value="newest";render();
    const first=list.firstElementChild;if(first){const sweep=document.createElement("span");sweep.className="signal-sweep";first.append(sweep);}
    $("letter-form").reset();formStartedAt=null;$("char-count").textContent="0 / 600";
    toast("LETTER RECEIVED");
    playPing();
  });
  render();
})();