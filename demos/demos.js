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
  function eventUrl(id) { return window.location.origin + "/demo/?d=" + encodeURIComponent(id); }
  function renderEvent(event) {
    const title = event.title || "Untitled Demo Day";
    const canAdmin = isAdmin(session?.user);
    return `<article class="event-card" data-id="${esc(event.id)}">
      ${canAdmin ? `<button class="delete-event-button" data-delete="${esc(event.id)}" data-name="${esc(title)}" aria-label="Delete demo day" title="Delete demo day">×</button>` : ""}
      <div class="event-main"><h3 class="event-name">${esc(title)}</h3><div class="event-subtitle">Paddle demo day</div></div>
      <div class="event-detail"><span class="event-detail-label">Date</span><span class="event-detail-value">${esc(formatDate(event.event_date))}</span></div>
      <div class="event-detail"><span class="event-detail-label">Time &amp; Duration</span><span class="event-detail-value">${esc(formatTime(event.start_time))} · ${esc(formatDuration(event.duration_minutes))}</span></div>
      <div class="event-detail event-location"><span class="event-detail-label">Location</span><span class="event-detail-value">${esc(event.location)}</span><span class="event-detail-sub">${esc(event.address || "")}</span></div>
      <div class="event-actions">
        <a class="button button-primary" target="_blank" rel="noopener" href="/demo/?d=${encodeURIComponent(event.id)}">Visit →</a>
        <button class="button button-secondary" data-copy="${esc(event.id)}">Copy ↗</button>
        ${canAdmin ? `<button class="button button-neutral" data-track="${esc(event.id)}" data-title="${esc(title)}">Track Visitors</button><a class="button button-secondary" href="/demo/?p=edit&amp;d=${encodeURIComponent(event.id)}">Edit</a>` : ""}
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
  $("analytics-close").addEventListener("click",closeAnalytics);
  $("visitor-analytics-modal").addEventListener("click",event=>{if(event.target===$("visitor-analytics-modal"))closeAnalytics();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeAnalytics();});
  list.addEventListener("click",event=>{
    const copy=event.target.closest("[data-copy]"), del=event.target.closest("[data-delete]"), track=event.target.closest("[data-track]");
    if(copy)copyLink(copy.dataset.copy);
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