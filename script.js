(() => {
  // Supabase public project configuration. The publishable key is intended for browser use;
  // database access is restricted by the table's Row Level Security policies.
  const SUPABASE_URL = "https://wxtqzrmmcdalbddqlysj.supabase.co";
  const SUPABASE_KEY = "sb_publishable__NSFX-VOvXc8HuSHmss4Fg_E767hU_T";
  const PAGE_SIZE = 3;
  let entries = [];
  let page = 1, archive = false;
  let loading = true;
  const $ = id => document.getElementById(id);
  const list = $("entries"), pagination = $("pagination");
  const headers = {
    "apikey": SUPABASE_KEY,
    "Authorization": `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json"
  };
  async function api(path, options={}) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: {...headers, ...(options.headers || {})}
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Supabase request failed (${response.status}): ${detail}`);
    }
    if (response.status === 204) return null;
    return response.json();
  }
  function normalize(row) {
    return {
      id: Number(row.id),
      name: row.name,
      subject: row.subject || "",
      message: row.message,
      date: row.created_at,
      kudos: Number(row.kudos) || 0
    };
  }
  async function load() {
    try {
      const rows = await api("guestbook_messages?select=id,name,subject,message,created_at,kudos&order=created_at.desc");
      entries = rows.map(normalize);
      render();
    } catch (error) {
      console.error(error);
      $("entry-count").textContent = "Unable to access the records.";
      toast("COULD NOT LOAD MESSAGES — PLEASE REFRESH");
    } finally {
      loading = false;
    }
  }
  function dateLabel(value) {
    return new Intl.DateTimeFormat(undefined,{year:"numeric",month:"short",day:"2-digit"}).format(new Date(value)).toUpperCase();
  }
  function sorted() {
    const mode=$("sort").value;
    return [...entries].sort((a,b)=>mode==="oldest"?new Date(a.date)-new Date(b.date):mode==="kudos"?b.kudos-a.kudos:new Date(b.date)-new Date(a.date));
  }
  function render() {
    const all=sorted(), totalPages=Math.max(1,Math.ceil(all.length/PAGE_SIZE));
    page=Math.min(page,totalPages);
    const visible=archive?all.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE):all.slice(0,PAGE_SIZE);
    $("entry-count").textContent=loading ? "Receiving transmissions…" : `${entries.length} ${entries.length===1?"RECORD":"RECORDS"} IN ARCHIVE`;
    $("received-count").textContent=String(entries.length).padStart(2,"0");
    $("empty-state").hidden=visible.length!==0;
    list.innerHTML="";
    visible.forEach(e=>{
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
      const updateKudosLabel=()=>{kudos.innerHTML='<span class="heart" aria-hidden="true">♡</span><span>KUDOS</span><span>'+e.kudos+'</span>';kudos.setAttribute("aria-label","Give kudos to "+e.name+". Total: "+e.kudos);};
      updateKudosLabel();
      kudos.addEventListener("click", async ()=>{
        if(kudos.disabled) return;
        kudos.disabled=true;
        try {
          const result=await api("rpc/increment_guestbook_kudos",{
            method:"POST", body:JSON.stringify({message_id:e.id})
          });
          e.kudos=Number(result);
          updateKudosLabel();
          if($("sort").value==="kudos") render();
        } catch(error) {
          console.error(error);
          toast("KUDOS COULD NOT BE SAVED");
        } finally { kudos.disabled=false; }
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
      const ctx=new AudioCtx(), oscillator=ctx.createOscillator(), gain=ctx.createGain();
      oscillator.type="sine"; oscillator.frequency.setValueAtTime(880,ctx.currentTime);
      gain.gain.setValueAtTime(0.0001,ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.028,ctx.currentTime+0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.22);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime+0.23);
      oscillator.onended=()=>ctx.close();
    } catch {}
  }
  let formStartedAt=null, lastSubmissionAt=0;
  $("letter-form").addEventListener("input",()=>{if(formStartedAt===null)formStartedAt=Date.now();});
  $("letter-form").addEventListener("submit",async e=>{
    e.preventDefault();
    const name=$("sender").value.trim(), subject=$("subject").value.trim(), message=$("message").value.trim();
    const honeypot=$("website");
    if(honeypot && honeypot.value.trim()) return;
    if(formStartedAt===null || Date.now()-formStartedAt<1200){toast("PLEASE TAKE A MOMENT BEFORE TRANSMITTING");return;}
    if(Date.now()-lastSubmissionAt<20000){toast("PLEASE WAIT BEFORE SENDING ANOTHER MESSAGE");return;}
    if(!name||!message){toast("PLEASE COMPLETE THE REQUIRED FIELDS");return;}
    if(name.length>32 || subject.length>48 || message.length>600){toast("PLEASE SHORTEN YOUR MESSAGE");return;}
    const submit=$("letter-form").querySelector('[type="submit"]');
    lastSubmissionAt=Date.now(); if(submit) submit.disabled=true;
    try {
      const inserted=await api("guestbook_messages",{
        method:"POST",
        headers:{"Prefer":"return=representation"},
        body:JSON.stringify({name,subject,message})
      });
      const fresh=normalize(inserted[0]);
      entries.unshift(fresh); archive=false; page=1; $("sort").value="newest"; render();
      const first=list.firstElementChild;
      if(first){const sweep=document.createElement("span");sweep.className="signal-sweep";first.append(sweep);}
      $("letter-form").reset();formStartedAt=null;$("char-count").textContent="0 / 600";
      toast("LETTER RECEIVED"); playPing();
    } catch(error) {
      console.error(error);
      toast("TRANSMISSION FAILED — PLEASE TRY AGAIN");
    } finally { if(submit) submit.disabled=false; }
  });
  load();
  // Refresh the public feed periodically so other visitors' submissions appear without reloading.
  setInterval(async ()=>{
    try {
      const rows=await api("guestbook_messages?select=id,name,subject,message,created_at,kudos&order=created_at.desc");
      const incoming=rows.map(normalize);
      const changed=incoming.length!==entries.length || incoming.some((x,i)=>!entries[i] || x.id!==entries[i].id || x.kudos!==entries[i].kudos);
      if(changed){entries=incoming;render();}
    } catch(error) { console.warn("Background guestbook refresh failed",error); }
  },15000);
})();