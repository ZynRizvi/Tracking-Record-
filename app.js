(() => {
  const $ = id => document.getElementById(id);
  const config = window.APP_CONFIG || {};
  const configured = config.SUPABASE_URL && !config.SUPABASE_URL.startsWith("PASTE_") && config.SUPABASE_ANON_KEY && !config.SUPABASE_ANON_KEY.startsWith("PASTE_");
  let sb, session, parcels=[], page=0, pageSize=50, currentReport=[];
  const fmt = n => "Rs. " + Number(n||0).toLocaleString("en-PK",{maximumFractionDigits:2});
  const localInput = d => { const x=new Date(d.getTime()-d.getTimezoneOffset()*60000); return x.toISOString().slice(0,16); };
  const dateOnly = s => s ? s.slice(0,10) : "";
  const today = () => dateOnly(localInput(new Date()));
  const escapeHtml = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function msg(id,text,error=false){$(id).textContent=text;$(id).style.color=error?"#b42318":"#137547";}
  function showLogin(){ $("loginView").classList.remove("hidden"); $("appView").classList.add("hidden");}
  function showApp(){ $("loginView").classList.add("hidden"); $("appView").classList.remove("hidden"); $("userEmail").textContent=session?.user?.email||"";}
  function init(){
    if(!configured){$("loginMsg").textContent="App not connected yet. Set Supabase URL and anon key in config.js, then reload.";return;}
    if(!window.supabase){$("loginMsg").textContent="Connection library did not load. Check internet and reload.";return;}
    sb=window.supabase.createClient(config.SUPABASE_URL,config.SUPABASE_ANON_KEY);
    sb.auth.getSession().then(({data})=>{session=data.session;if(session){showApp();refreshAll();}else showLogin();});
    sb.auth.onAuthStateChange((_event,s)=>{session=s;if(s){showApp();refreshAll();}else showLogin();});
  }
  $("loginForm").addEventListener("submit",async e=>{e.preventDefault();if(!sb){init();if(!sb)return;}msg("loginMsg","Signing in…");const {error}=await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)msg("loginMsg",error.message,true);});
  $("logoutBtn").addEventListener("click",()=>sb?.auth.signOut());
  function setForm(p={}){
    $("parcelId").value=p.id||"";$("tracking").value=p.tracking_number||"";
    $("bookingDate").value=p.booking_at?localInput(new Date(p.booking_at)):localInput(new Date());
    $("sender").value=p.sender_name||"";$("senderPhone").value=p.sender_phone||"";
    $("receiver").value=p.receiver_name||"";$("receiverPhone").value=p.receiver_phone||"";
    $("destination").value=p.destination||"";$("weight").value=p.weight??"";
    $("charges").value=p.booking_charges??0;$("cod").value=p.cod_amount??0;
    $("status").value=p.status||"Booked";$("deliveryDate").value=p.delivered_at?localInput(new Date(p.delivered_at)):"";
    $("notes").value=p.notes||"";$("formTitle").textContent=p.id?"Edit Parcel Record":"Add Parcel Record";
    toggleDelivery();window.scrollTo({top:0,behavior:"smooth"});
  }
  function toggleDelivery(){const delivered=$("status").value==="Delivered";$("deliveryDateWrap").classList.toggle("hidden",!delivered);if(delivered&&!$("deliveryDate").value)$("deliveryDate").value=localInput(new Date());}
  $("status").addEventListener("change",toggleDelivery);$("clearForm").addEventListener("click",()=>setForm());
  $("parcelForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!session)return;
    const id=$("parcelId").value||null, status=$("status").value;
    const bookingAt=new Date($("bookingDate").value).toISOString();
    const deliveredAt=status==="Delivered"?new Date($("deliveryDate").value||localInput(new Date())).toISOString():null;
    const record={tracking_number:$("tracking").value.trim(),booking_at:bookingAt,sender_name:$("sender").value.trim(),sender_phone:$("senderPhone").value.trim(),receiver_name:$("receiver").value.trim(),receiver_phone:$("receiverPhone").value.trim(),destination:$("destination").value.trim(),weight:$("weight").value?Number($("weight").value):null,booking_charges:Number($("charges").value||0),cod_amount:Number($("cod").value||0),status,delivered_at:deliveredAt,notes:$("notes").value.trim(),updated_by:session.user.id};
    msg("saveMsg","Saving…");
    let result;
    if(id){result=await sb.from("parcels").update(record).eq("id",id).select().single();}
    else {record.created_by=session.user.id;result=await sb.from("parcels").insert(record).select().single();}
    if(result.error){msg("saveMsg",result.error.message,true);return;}
    const saved=result.data;
    const {error:histError}=await sb.from("parcel_status_history").insert({parcel_id:saved.id,status,changed_at:new Date().toISOString(),changed_by:session.user.id});
    if(histError) console.warn(histError);
    msg("saveMsg","Parcel saved.");setForm();await refreshAll();
  });
  async function refreshAll(){await loadParcels(true);await generateReport();}
  async function loadParcels(reset=false){
    if(reset)page=0;
    let q=sb.from("parcels").select("*").order("booking_at",{ascending:false}).range(page*pageSize,(page+1)*pageSize-1);
    const search=$("search").value.trim();
    if(search)q=q.or(`tracking_number.ilike.%${search}%,sender_name.ilike.%${search}%,receiver_name.ilike.%${search}%,sender_phone.ilike.%${search}%,receiver_phone.ilike.%${search}%`);
    if($("statusFilter").value)q=q.eq("status",$("statusFilter").value);
    if($("fromDate").value)q=q.gte("booking_at",$("fromDate").value+"T00:00:00");
    if($("toDate").value)q=q.lte("booking_at",$("toDate").value+"T23:59:59");
    const {data,error}=await q;if(error){$("parcelRows").innerHTML=`<tr><td colspan="8">${escapeHtml(error.message)}</td></tr>`;return;}
    parcels=reset?(data||[]):parcels.concat(data||[]);renderRows();$("moreBtn").classList.toggle("hidden",(data||[]).length<pageSize);
  }
  function renderRows(){
    $("recordCount").textContent=`${parcels.length} records loaded`;
    if(!parcels.length){$("parcelRows").innerHTML='<tr><td colspan="8" class="empty">No matching parcels.</td></tr>';return;}
    $("parcelRows").innerHTML=parcels.map(p=>`<tr>
      <td><strong>${escapeHtml(p.tracking_number)}</strong></td>
      <td>${escapeHtml(new Date(p.booking_at).toLocaleString())}</td>
      <td>${escapeHtml(p.sender_name||"—")}<br><span class="muted">To: ${escapeHtml(p.receiver_name||"—")}</span></td>
      <td>${escapeHtml(p.destination||"—")}</td><td>${fmt(p.cod_amount)}</td><td><span class="badge">${escapeHtml(p.status)}</span></td>
      <td>${p.delivered_at?escapeHtml(new Date(p.delivered_at).toLocaleString()):"—"}</td>
      <td><div class="actions"><button class="outline" data-edit="${p.id}">Edit</button><button class="outline" data-history="${p.id}">History</button></div></td>
    </tr>`).join("");
    $("parcelRows").querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>setForm(parcels.find(p=>p.id===b.dataset.edit))));
    $("parcelRows").querySelectorAll("[data-history]").forEach(b=>b.addEventListener("click",()=>loadHistory(b.dataset.history)));
  }
  async function loadHistory(id){
    const {data,error}=await sb.from("parcel_status_history").select("status,changed_at,changed_by").eq("parcel_id",id).order("changed_at",{ascending:false});
    if(error){$("historyBox").textContent=error.message;return;}
    $("historyBox").innerHTML=(data||[]).length?(data||[]).map(h=>`<div class="history-item"><strong>${escapeHtml(h.status)}</strong><div>${escapeHtml(new Date(h.changed_at).toLocaleString())}</div></div>`).join(""):"No history yet.";
    document.querySelector("#historyBox").scrollIntoView({behavior:"smooth",block:"center"});
  }
  $("filterBtn").addEventListener("click",()=>loadParcels(true));$("search").addEventListener("keydown",e=>{if(e.key==="Enter")loadParcels(true);});
  $("resetFilter").addEventListener("click",()=>{$("search").value="";$("statusFilter").value="";$("fromDate").value="";$("toDate").value="";loadParcels(true);});
  $("moreBtn").addEventListener("click",()=>{page++;loadParcels(false);});
  async function generateReport(){
    if(!sb)return;const d=$("reportDate").value||today();$("reportDate").value=d;
    const start=d+"T00:00:00",end=d+"T23:59:59";
    const [b,del]=await Promise.all([
      sb.from("parcels").select("cod_amount").gte("booking_at",start).lte("booking_at",end),
      sb.from("parcels").select("cod_amount").eq("status","Delivered").gte("delivered_at",start).lte("delivered_at",end)
    ]);
    if(b.error||del.error){msg("saveMsg",b.error?.message||del.error?.message,true);return;}
    const sum=a=>(a||[]).reduce((s,p)=>s+Number(p.cod_amount||0),0);
    $("reportBooked").textContent=fmt(sum(b.data));$("reportDelivered").textContent=fmt(sum(del.data));
    const td=today(), tStart=td+"T00:00:00", tEnd=td+"T23:59:59";
    const [todayBooked,todayDelivered,todayCount]=await Promise.all([
      sb.from("parcels").select("cod_amount").gte("booking_at",tStart).lte("booking_at",tEnd),
      sb.from("parcels").select("cod_amount").eq("status","Delivered").gte("delivered_at",tStart).lte("delivered_at",tEnd),
      sb.from("parcels").select("id",{count:"exact",head:true}).gte("booking_at",tStart).lte("booking_at",tEnd)
    ]);
    $("bookingCod").textContent=fmt(sum(todayBooked.data));
    $("deliveredCod").textContent=fmt(sum(todayDelivered.data));
    $("todayCount").textContent=todayCount.count??0;
    currentReport=[{report_date:d,booking_cod:sum(b.data),delivered_cod:sum(del.data),parcels_booked:count??0}];
  }
  $("reportBtn").addEventListener("click",generateReport);$("reportDate").value=today();
  function downloadCsv(filename,rows){
    if(!rows.length){alert("No data to export.");return;}
    const keys=Object.keys(rows[0]),csv=[keys.join(","),...rows.map(r=>keys.map(k=>`"${String(r[k]??"").replace(/"/g,'""')}"`).join(","))].join("\r\n");
    const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
  }
  $("exportBtn").addEventListener("click",()=>downloadCsv("mp-parcel-records.csv",parcels.map(p=>({tracking_number:p.tracking_number,booking_at:p.booking_at,sender_name:p.sender_name,sender_phone:p.sender_phone,receiver_name:p.receiver_name,receiver_phone:p.receiver_phone,destination:p.destination,weight:p.weight,booking_charges:p.booking_charges,cod_amount:p.cod_amount,status:p.status,delivered_at:p.delivered_at,notes:p.notes}))));
  $("reportExport").addEventListener("click",()=>downloadCsv("mp-cod-report.csv",currentReport));
  if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(console.warn));
  init();
})();