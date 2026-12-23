(() => {
  "use strict";
  const URL = "https://qyhzxfserrvsgutfhyel.supabase.co";
  const KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5aHp4ZnNlcnJ2c2d1dGZoeWVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY4MDQ4MDIsImV4cCI6MjA5MjM4MDgwMn0.5guDdk5wnohJw_czrfH4WxUZpZvi6l_0W9jGDmZ4jY4";
  const db = window.supabase?.createClient(URL, KEY);
  const $ = id => document.getElementById(id);
  const list = $("event-list"), count = $("event-count"), account = $("account-button");
  const popover = $("account-popover"), toast = $("toast");
  let session = null, events = [], toastTimer = 0, analyticsId = 0, analyticsReturn = null;
  const isAdmin = user => window.PBTRKRAuthorization?.isAdminUser(user) === true;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
  const formatDate = value => {
    if (!value) return "Date TBD";
    const [year, month, day] = value.slice(0,10).split("-").map(Number);
    return new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric"})
      .format(new Date(year,month-1,day));
  };
  const formatTime = value => {
    const match = String(value || "").match(/^(\d{1,2}):(\d{2})/);
    return match ? new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit"})
      .format(new Date(2000,0,1,Number(match[1]),Number(match[2]))) : "Time TBD";
  };
  const formatDuration = value => {
    const n = Number(value);
    if (!n) return "Duration TBD";
    return n >= 60 ? (n % 60 ? Math.floor(n/60) + " hr " + n%60 + " min" : n/60 + " hr") : n + " min";
  };
  function notify(message) {
    toast.textContent = message; toast.classList.add("is-visible");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("is-visible"),2300);
  }
  function eventUrl(eventOrId) { const event=typeof eventOrId==="string"?events.find(item=>item.id===eventOrId):eventOrId;return window.location.origin + "/demo/" + encodeURIComponent(event?.slug||event?.id||eventOrId); }
  function renderEvent(event) {
    const title = event.title || "Untitled Demo Day";
    const canAdmin = isAdmin(session?.user);
    return `<article class="event-card" data-id="${esc(event.id)}">
      ${canAdmin ? `<a class="edit-event-icon" href="/demo/?p=edit&amp;d=${encodeURIComponent(event.id)}" aria-label="Edit demo day" title="Edit demo day">✎</a><button class="delete-event-button" data-delete="${esc(event.id)}" data-name="${esc(title)}" aria-label="Delete demo day" title="Delete demo day">×</button>` : ""}
      <div class="event-main"><h3 class="event-name">${esc(title)}</h3><div class="event-subtitle">Paddle demo day</div></div>
      <div class="event-detail"><span class="event-detail-label">Date</span><span class="event-detail-value">${esc(formatDate(event.event_date))}</span></div>
      <div class="event-detail"><span class="event-detail-label">Time &amp; Duration</span><span class="event-detail-value">${esc(formatTime(event.start_time))} · ${esc(formatDuration(event.duration_minutes))}</span></div>
      <div class="event-detail event-location"><span class="event-detail-label">Location</span><span class="event-detail-value">${esc(event.location)}</span><span class="event-detail-sub">${esc(event.address || "")}</span></div>
      <div class="event-actions">
        <a class="button button-primary" target="_blank" rel="noopener" href="/demo/${encodeURIComponent(event.slug||event.id)}">Visit →</a>
        <button class="button button-secondary" data-copy="${esc(event.id)}">Copy ↗</button><button class="button button-neutral" data-download="${esc(event.id)}">Download ↓</button>
        ${canAdmin ? `<button class="button button-neutral" data-track="${esc(event.id)}" data-title="${esc(title)}">Track Visitors</button>` : ""}
      </div>
    </article>`;
  }
  function renderEvents() {
    count.textContent = String(events.length);
    list.innerHTML = events.length ? events.map(renderEvent).join("") :
      '<div class="state-card"><div><strong>No demo days scheduled yet.</strong>Check back soon for the next paddle demo.</div></div>';
  }
  async function loadEvents() {
    if (!db) { list.innerHTML = '<div class="state-card">Demo service unavailable.</div>'; return; }
    try {
      const {data,error} = await db.from("demo_events").select("*")
        .eq("status","published").order("event_date",{ascending:true}).order("start_time",{ascending:true});
      if (error) throw error;
      events = data || []; renderEvents();
    } catch (error) {
      console.error("Could not load demo days:",error);
      list.innerHTML = '<div class="state-card">We could not load demo days. Refresh to try again.</div>';
    }
  }
  let downloadEvent=null;
  function openDownloadModal(id){downloadEvent=events.find(item=>item.id===id);if(!downloadEvent)return;const modal=$("download-modal");modal.classList.remove("is-hidden");document.body.classList.add("download-open");$("download-event-title").textContent=downloadEvent.title||"Demo Day";}
  function closeDownloadModal(){const modal=$("download-modal");if(modal)modal.classList.add("is-hidden");document.body.classList.remove("download-open");downloadEvent=null;}
  function flyerDate(value){if(!value)return "DATE TBD";const [y,m,d]=value.slice(0,10).split("-").map(Number);const dt=new Date(y,m-1,d);return new Intl.DateTimeFormat("en-US",{weekday:"long"}).format(dt).toUpperCase()+" "+m+"/"+d;}
  function flyerTime(value,duration){const match=String(value||"").match(/^(\d{1,2}):(\d{2})/);if(!match)return "TIME TBD";const start=new Date(2000,0,1,+match[1],+match[2]);const end=new Date(start.getTime()+(Number(duration)||90)*60000);const fmt=d=>{let h=d.getHours()%12||12,mm=d.getMinutes(),ap=d.getHours()<12?"AM":"PM";return h+(mm?":"+String(mm).padStart(2,"0"):"")+ap};return fmt(start)+" - "+fmt(end);}
  function fitCanvasText(ctx,value,maxWidth,startSize,minSize=24){let size=startSize;do{ctx.font=size+'px "Bebas Neue"';if(ctx.measureText(value).width<=maxWidth||size<=minSize)break;size-=1}while(size>minSize);return size;}
  async function downloadFlyer(){
  if(!downloadEvent)return;
  const button=$("flyer-download");button.disabled=true;
  try{
    await document.fonts.load('40px "Bebas Neue"');
    const templateResponse=await fetch("/demo/flyer-template.webp.txt",{cache:"force-cache"});
    if(!templateResponse.ok)throw new Error("Flyer template could not be loaded");
    const templateData=(await templateResponse.text()).trim();
    const template=new Image();
    template.src="data:image/webp;base64,"+templateData;
    await new Promise((resolve,reject)=>{template.onload=resolve;template.onerror=()=>reject(new Error("Flyer template image could not be decoded"));});
    const canvas=document.createElement("canvas");canvas.width=631;canvas.height=869;
    const ctx=canvas.getContext("2d");ctx.drawImage(template,0,0,631,869);
    const lines=[
      [flyerDate(downloadEvent.event_date)],
      [flyerTime(downloadEvent.start_time,downloadEvent.duration_minutes)],
      [String(downloadEvent.location||"LOCATION TBD").toUpperCase()],
      ["PBTRKR.APP/DEMO/"+String(downloadEvent.slug||downloadEvent.id).toUpperCase()]
    ];
    // The template has fixed labels on the left and writing lines on the right.
    // Keep all event values inside that right-hand column and baseline them to each line.
    const baselines=[706,749,792,835];
    const valueX=184;
    const maxValueWidth=390;
    lines.forEach(([rawValue],i)=>{
      const value=String(rawValue||"").toUpperCase();
      let size=40;
      ctx.textAlign="left";
      ctx.textBaseline="alphabetic";
      ctx.fillStyle="#090809";
      do {
        ctx.font=size+'px "Bebas Neue"';
        if(ctx.measureText(value).width<=maxValueWidth||size<=24)break;
        size--;
      } while(size>24);
      ctx.fillText(value,valueX,baselines[i],maxValueWidth);
    });
    const link=document.createElement("a");link.download="PBTRKR-Demo-Day-"+(downloadEvent.slug||"flyer")+".png";link.href=canvas.toDataURL("image/png");link.click();
  }catch(error){console.error("Flyer generation failed",error);notify("Could not generate the flyer. Please try again.");}
  finally{button.disabled=false;}
}
async function loadHtml2Canvas(){
    if(typeof window.html2canvas==="function")return window.html2canvas;
    if(window.__pbtrkrHtml2CanvasPromise)return window.__pbtrkrHtml2CanvasPromise;
    window.__pbtrkrHtml2CanvasPromise=(async()=>{
      const sources=[
        "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
        "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js"
      ];
      let lastError;
      for(const src of sources){
        try{
          await new Promise((resolve,reject)=>{
            const script=document.createElement("script");
            script.src=src;script.async=true;
            script.onload=()=>typeof window.html2canvas==="function"?resolve():reject(new Error("Screenshot library did not initialize"));
            script.onerror=()=>reject(new Error("Could not load "+src));
            document.head.appendChild(script);
          });
          if(typeof window.html2canvas==="function")return window.html2canvas;
        }catch(error){lastError=error;console.warn("Screenshot library source failed",src,error);}
      }
      throw lastError||new Error("Screenshot library could not be loaded from either CDN");
    })();
    try{return await window.__pbtrkrHtml2CanvasPromise;}
    catch(error){window.__pbtrkrHtml2CanvasPromise=null;throw error;}
  }
  async function downloadPlaceholder(){
    if(!downloadEvent)return;
    const button=$("placeholder-download"),oldLabel=button.textContent;
    let frame;
    button.disabled=true;button.textContent="Preparing screenshot…";
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    try{
      // The modal is on /demos, so render the actual public /demo/{slug} page
      // in a same-origin iframe before trying to capture its event card.
      frame=document.createElement("iframe");
      frame.setAttribute("aria-hidden","true");
      Object.assign(frame.style,{position:"fixed",left:"-20000px",top:"0",width:"1640px",height:"810px",border:"0",opacity:"0",pointerEvents:"none"});
      frame.src=eventUrl(downloadEvent);
      document.body.appendChild(frame);
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error("The Demo Day page took too long to load.")),20000);
        frame.addEventListener("load",()=>{clearTimeout(timer);resolve()},{once:true});
        frame.addEventListener("error",()=>{clearTimeout(timer);reject(new Error("Could not open the Demo Day page for capture."))},{once:true});
      });
      const win=frame.contentWindow,doc=frame.contentDocument;
      if(!win||!doc)throw new Error("Could not access the Demo Day page.");
      let card=null,paddleSection=null;
      const deadline=Date.now()+20000;
      while(Date.now()<deadline){
        card=doc.querySelector("#app .demo-card");
        paddleSection=card?.querySelector(".paddle-marquee")?.closest(".section");
        if(card&&paddleSection)break;
        await wait(150);
      }
      if(!card||!paddleSection)throw new Error("The Demo Day page did not finish rendering its event and paddle lineup.");
      await doc.fonts?.ready;
      await Promise.all(Array.from(card.querySelectorAll("img")).map(async img=>{
        img.loading="eager";
        if(!img.complete)await new Promise(resolve=>{
          img.addEventListener("load",resolve,{once:true});img.addEventListener("error",resolve,{once:true});setTimeout(resolve,10000);
        });
        if(img.complete&&img.naturalWidth>0&&img.decode){try{await img.decode()}catch{}}
      }));
      let capture=win.html2canvas;
      if(typeof capture!=="function"){
        let lastError;
        for(const src of ["https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js","https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js"]){
          try{
            await new Promise((resolve,reject)=>{
              const script=doc.createElement("script");script.src=src;script.async=true;
              script.onload=()=>typeof win.html2canvas==="function"?resolve():reject(new Error("Screenshot library did not initialize."));
              script.onerror=()=>reject(new Error("Could not load screenshot library."));
              doc.head.appendChild(script);
            });
            capture=win.html2canvas;break;
          }catch(error){lastError=error}
        }
        if(typeof capture!=="function")throw lastError||new Error("Screenshot library unavailable.");
      }
      const rect=card.getBoundingClientRect();
      if(rect.width<100||rect.height<100)throw new Error("The Demo Day page has not finished laying out.");
      const source=await capture(card,{backgroundColor:null,scale:2,useCORS:true,allowTaint:false,logging:false,width:Math.ceil(rect.width),height:Math.ceil(rect.height),windowWidth:1640,windowHeight:810,onclone:cloneDoc=>{
        const clone=cloneDoc.querySelector("#app .demo-card");
        if(clone){
          clone.querySelectorAll(".paddle-grid").forEach(grid=>{grid.style.animation="none";grid.style.transform="none"});
          clone.querySelectorAll(".paddle-marquee").forEach(track=>{track.style.maskImage="none";track.style.webkitMaskImage="none";track.style.overflow="hidden"});
          clone.querySelectorAll("img").forEach(img=>{img.loading="eager";img.style.objectFit="contain"});
        }
      }});
      if(!source.width||!source.height)throw new Error("Screenshot capture returned an empty image.");
      const width=1640,height=810,cardWidth=654,scale=cardWidth/rect.width;
      const stage=document.createElement("canvas");stage.width=width;stage.height=height;
      const ctx=stage.getContext("2d");if(!ctx)throw new Error("Could not create the screenshot canvas.");
      ctx.fillStyle="#0b1220";ctx.fillRect(0,0,width,height);
      const glow=ctx.createRadialGradient(260,700,20,260,700,620);
      glow.addColorStop(0,"rgba(83,28,55,.20)");glow.addColorStop(1,"rgba(11,18,32,0)");
      ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
      const sourceScale=source.width/rect.width,paddleTop=paddleSection.getBoundingClientRect().top-rect.top;
      ctx.drawImage(source,0,0,source.width,source.height,(width-cardWidth)/2,110-paddleTop*scale,cardWidth,source.height/sourceScale*scale);
      const link=document.createElement("a");link.download="PBTRKR-Demo-Day-"+(downloadEvent.slug||downloadEvent.id)+"-screenshot.png";link.href=stage.toDataURL("image/png");link.click();
    }catch(error){console.error("Demo Day screenshot failed",error);notify("Screenshot failed: "+(error?.message||String(error)).slice(0,150))}
    finally{if(frame)frame.remove();button.disabled=false;button.textContent=oldLabel}
  }
  function closeAnalytics() { analyticsId++; $("visitor-analytics-modal").classList.add("is-hidden"); $("analytics-content").innerHTML = ""; document.body.classList.remove("analytics-open"); if (analyticsReturn?.isConnected) analyticsReturn.focus(); analyticsReturn=null; }
  function syncSession(nextSession) {
    session = nextSession || null;
    if (account) account.textContent = session?.user?.email || "Sign In";
    $("account-email").textContent = session?.user?.email || "Account";
    $("account-role").textContent = isAdmin(session?.user) ? "PBTRKR Administrator" : "Account";

    if (!isAdmin(session?.user)) closeAnalytics();
    renderEvents();
  }
  function goToAdminLogin() { location.assign("/clinic/?p=auth&next=demos"); }
  function goToAdminCreate() { location.assign("/clinic/?p=auth&next=demos-create"); }
  account.addEventListener("click",event=>{
    event.preventDefault();
    if (session?.user) popover.classList.toggle("is-hidden"); else goToAdminLogin();
  });
  $("account-sign-out").addEventListener("click",async()=>{
    $("account-sign-out").disabled=true;
    try { const {error}=await db.auth.signOut(); if(error)throw error; syncSession(null); popover.classList.add("is-hidden"); notify("Signed out."); }
    catch(error){notify(error.message || "Could not sign out.");}
    finally{$("account-sign-out").disabled=false;}
  });
  $("create-event-button").addEventListener("click",async event=>{
    event.preventDefault();
    const {data,error}=await db.auth.getSession();
    if(error || !isAdmin(data?.session?.user)){goToAdminCreate();return;}
    location.assign("/demo/?p=create");
  });
  async function copyLink(id) {
    const link=eventUrl(id);
    const fallbackCopy=()=>{
      const field=document.createElement("textarea"); field.value=link; field.readOnly=true;
      field.style.position="fixed"; field.style.left="-9999px"; field.style.top="0";
      document.body.appendChild(field); field.focus(); field.select(); field.setSelectionRange(0,link.length);
      const ok=document.execCommand("copy"); field.remove(); return ok;
    };
    try {
      if(navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(link); }
        catch { if(!fallbackCopy()) throw Error("Clipboard unavailable"); }
      } else if(!fallbackCopy()) throw Error("Clipboard unavailable");
      notify("Demo day link copied.");
    } catch(error){console.error("Copy demo link failed",error);notify("Could not copy the link. Try opening the demo and copying its address.");}
  }
  async function deleteEvent(button) {
    if(!isAdmin(session?.user))return;
    if(!confirm("Delete this demo day?\n\n"+(button.dataset.name || "Demo day")))return;
    button.disabled=true;
    try {
      const {data,error}=await db.from("demo_events").delete().eq("id",button.dataset.delete).select("id").maybeSingle();
      if(error)throw error;
      if(!data)throw Error("Demo day was not deleted. Check administrator permissions.");
      events=events.filter(item=>item.id!==button.dataset.delete); renderEvents(); notify("Demo day deleted.");
    } catch(error){notify(error.message || "Delete failed.");button.disabled=false;}
  }
  const fmtTime = value => {
    if(!value)return "Unavailable"; const date=new Date(value);
    return Number.isNaN(date.getTime())?"Unavailable":new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeStyle:"short"}).format(date);
  };
  function visitorAnalyticsHtml(rows,title) {
    const deviceCount=new Set(rows.map(row=>row.device_id).filter(Boolean)).size;
    const first=rows.length?fmtTime(rows[rows.length-1].time):"—";
    const last=rows.length?fmtTime(rows[0].time):"—";
    return `<header class="analytics-header"><span class="eyebrow">PBTRKR DEMO DAYS</span><h2>Visitor Analytics</h2><p>${esc(title)}</p></header>
      <div class="analytics-summary">
        <article><span>TOTAL VISITS</span><strong>${rows.length}</strong></article>
        <article><span>UNIQUE DEVICES</span><strong>${deviceCount}</strong></article>
        <article><span>FIRST VISIT</span><strong>${esc(first)}</strong></article>
        <article><span>LAST VISIT</span><strong>${esc(last)}</strong></article>
      </div><section class="analytics-recent"><div class="analytics-section-heading"><div><span class="eyebrow">LATEST ACTIVITY</span><h3>Recent visitors</h3></div><span>${rows.length} visits</span></div>
      <div class="visitor-list">${rows.length?rows.map(row=>`<article class="visitor-row">
        <div class="visitor-row-heading"><time>${esc(fmtTime(row.time))}</time><span class="visitor-ip">${esc(row.ip || "IP unavailable")}</span></div>
        <div class="visitor-details">
          <div><span>Approx. location</span><strong>${esc([row.city,row.region].filter(Boolean).join(", ") || "Unavailable")}</strong></div>
          <div><span>Organization / ISP</span><strong>${esc(row.org || "Unavailable")}</strong></div>
          <div><span>Device ID</span><strong>${esc(row.device_id || "Unavailable")}</strong></div>
          <div><span>Browser / User agent</span><strong>${esc(row.userAgent || "Unavailable")}</strong></div>
          <div><span>Page visited</span><strong>${esc(row.page || "Unavailable")}</strong></div>
          <div class="visitor-full-url"><span>Full URL</span><strong>${esc(row.full_url || "Unavailable")}</strong></div>
        </div></article>`).join(""):'<div class="state-card">No visits have been recorded for this demo day yet.</div>'}</div></section>
      <p class="analytics-privacy-note">Location is approximate and based on IP address. No street or home address is collected.</p>`;
  }
  async function openAnalytics(button) {
    if(!isAdmin(session?.user))return;
    const request=++analyticsId, id=button.dataset.track, title=button.dataset.title || "Demo day"; analyticsReturn=button;
    $("visitor-analytics-modal").classList.remove("is-hidden"); document.body.classList.add("analytics-open");
    $("analytics-content").innerHTML='<div class="analytics-loading">Loading visitor analytics…</div>';
    try {
      const {data:authData,error:authError}=await db.auth.getSession();
      if(authError)throw authError;
      if(!isAdmin(authData?.session?.user))throw Error("Administrator access required.");
      const {data,error}=await db.from("visitors").select("*").eq("demo_event_id",id).order("time",{ascending:false});
      if(error)throw error;
      if(request!==analyticsId)return;
      $("analytics-content").innerHTML=visitorAnalyticsHtml(data||[],title);
    } catch(error) {
      if(request!==analyticsId)return;
      $("analytics-content").innerHTML='<div class="analytics-error"><strong>Analytics could not be loaded.</strong><span>'+esc(error.message||"Please try again.")+'</span></div>';
    }
  }
  $("download-close").addEventListener("click",closeDownloadModal);$("download-modal").addEventListener("click",event=>{if(event.target===$("download-modal"))closeDownloadModal()});$("flyer-download").addEventListener("click",downloadFlyer);$("placeholder-download").addEventListener("click",downloadPlaceholder);document.addEventListener("keydown",event=>{if(event.key==="Escape"){closeAnalytics();closeDownloadModal()}});
  $("analytics-close").addEventListener("click",closeAnalytics);
  $("visitor-analytics-modal").addEventListener("click",event=>{if(event.target===$("visitor-analytics-modal"))closeAnalytics();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeAnalytics();});
  list.addEventListener("click",event=>{
    const copy=event.target.closest("[data-copy]"), del=event.target.closest("[data-delete]"), track=event.target.closest("[data-track]"), download=event.target.closest("[data-download]");
    if(copy)copyLink(copy.dataset.copy);
    if(download)openDownloadModal(download.dataset.download);
    if(del)deleteEvent(del);
    if(track)openAnalytics(track);
  });
  if(db){
    db.auth.getSession().then(({data,error})=>{if(!error)syncSession(data?.session);}).catch(error=>console.error("Could not load admin session",error));
    db.auth.onAuthStateChange((_event,nextSession)=>syncSession(nextSession));
  } else {
    $("create-event-button").classList.add("is-hidden");
    list.innerHTML='<div class="state-card">Demo service is unavailable right now.</div>';
  }
  loadEvents();
})();