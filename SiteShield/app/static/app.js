const groups = {
 fire: [
  ["sprinkler","Sprinkler protection readiness","Readiness · 100 = strong",85],
  ["detection","Fire detection and alarm readiness","Readiness · 100 = strong",80],
  ["electrical","Electrical condition vulnerability","Vulnerability · 100 = severe",35],
  ["combustibles","Combustible storage exposure","Vulnerability · 100 = severe",40],
  ["housekeeping","Housekeeping vulnerability","Vulnerability · 100 = severe",25]
 ],
 flood: [
  ["flood_exposure","Site flood exposure","Exposure · 100 = severe",55],
  ["drainage","Drainage vulnerability","Vulnerability · 100 = severe",35],
  ["elevation","Critical assets elevation / protection","Readiness · 100 = strong",65],
  ["flood_barriers","Flood barriers and water ingress protection","Readiness · 100 = strong",40]
 ],
 quake: [
  ["seismic_zone","Regional seismic hazard indicator","Hazard · 100 = severe",35],
  ["structure","Structural vulnerability","Vulnerability · 100 = severe",40],
  ["anchoring","Equipment anchoring readiness","Readiness · 100 = strong",50],
  ["building_age","Building age / legacy design indicator","Indicator · 100 = older / higher concern",45]
 ]
};
function renderFields(){
 for(const [group,fields] of Object.entries(groups)){
  document.getElementById(group+"Fields").innerHTML=fields.map(([name,label,hint,val])=>`
   <div class="field"><div class="field-top"><label for="${name}">${label}</label><b id="${name}Value">${val}</b></div><small>${hint}</small><input class="range" id="${name}" name="${name}" type="range" min="0" max="100" value="${val}"></div>`).join("");
  fields.forEach(([name])=>document.getElementById(name).addEventListener("input",e=>document.getElementById(name+"Value").textContent=e.target.value));
 }
}
renderFields();
const form=document.getElementById("assessmentForm");
const numberFields=Object.values(groups).flat().map(x=>x[0]);
document.getElementById("demoBtn").addEventListener("click",()=>{
 const demo={sprinkler:20,detection:65,electrical:72,combustibles:68,housekeeping:45,flood_exposure:78,drainage:65,elevation:35,flood_barriers:25,seismic_zone:42,structure:48,anchoring:30,building_age:68};
 for(const [k,v] of Object.entries(demo)){document.getElementById(k).value=v;document.getElementById(k+"Value").textContent=v;}
});
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
let currentAssessment = null;
const simulatorFields = [
 ["sprinkler","Sprinkler readiness"],["detection","Fire detection readiness"],
 ["drainage","Drainage readiness"],["flood_barriers","Flood barrier readiness"],
 ["anchoring","Equipment anchoring readiness"],["electrical","Electrical vulnerability"],
 ["combustibles","Combustible storage vulnerability"],["housekeeping","Housekeeping vulnerability"]
];
function renderSimulator(inputs){
 currentAssessment = inputs;
 document.getElementById("simulator").classList.remove("hidden");
 document.getElementById("simFields").innerHTML = simulatorFields.map(([key,label])=>`
  <div class="sim-field"><label for="sim_${key}">${label}</label><div class="sim-value"><input id="sim_${key}" type="range" min="0" max="100" value="${inputs[key]}"><b id="sim_${key}_v">${inputs[key]}</b></div></div>`).join("");
 simulatorFields.forEach(([key])=>document.getElementById("sim_"+key).addEventListener("input",e=>document.getElementById("sim_"+key+"_v").textContent=e.target.value));
 document.getElementById("simOutput").innerHTML='<div class="eyebrow">SCENARIO COMPARISON</div><h3>Ready to test an improvement?</h3><p class="sub">Adjust the proposed values and click Compare scenario. Your saved baseline assessment will not be changed.</p>';
}
function renderResult(r){
 if(r.inputs) renderSimulator(r.inputs);
 document.getElementById("results").classList.remove("hidden");
 document.getElementById("resultTitle").textContent=r.property.property_name;
 document.getElementById("resultMeta").textContent=`${r.property.location} · ${r.property.property_type} · Assessment #${r.id}`;
 document.getElementById("overallScore").textContent=r.overall_score;
 document.getElementById("overallCategory").textContent=r.overall_category+" overall";
 const colors={Low:"#4d9a76",Moderate:"#c59a45",High:"#d27a43",Critical:"#bd5a4e"};
 document.getElementById("scoreGrid").innerHTML=Object.entries(r.scores).map(([k,v])=>`
 <div class="score-card"><div class="score-top"><span>${k} risk</span><span class="pill">${r.categories[k]}</span></div><div class="score">${v}<small style="display:inline"> / 100</small></div><div class="bar"><span style="width:${v}%;background:${colors[r.categories[k]]}"></span></div><small>Prototype screening indicator</small></div>`).join("");
 document.getElementById("recommendations").innerHTML=r.recommendations.map(x=>`
 <div class="recommendation"><span class="priority ${x.priority}">${esc(x.priority)}</span><div><b>${esc(x.hazard)} · ${esc(x.action)}</b><p>${esc(x.reason)}</p></div></div>`).join("");
 document.getElementById("methodNote").textContent=`Method: 70% transparent rule-based score + 30% Random Forest estimate. ML model: ${r.method.ml_model}. ${r.disclaimer}`;
 document.getElementById("results").scrollIntoView({behavior:"smooth",block:"start"});
}
form.addEventListener("submit",async e=>{
 e.preventDefault();
 const btn=document.getElementById("runBtn");btn.disabled=true;btn.textContent="Calculating…";
 const fd=new FormData(form);const data=Object.fromEntries(fd.entries());
 for(const k of numberFields)data[k]=Number(data[k]);
 try{
  const res=await fetch("/api/assessments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  const body=await res.json();if(!res.ok)throw new Error(body.detail||"Could not calculate assessment");
  renderResult(body);await loadHistory();
 }catch(err){showMessage(err.message+" — check that the backend is running.","error");}
 finally{btn.disabled=false;btn.innerHTML='Run risk assessment <span>→</span>';}
});

document.getElementById("simulateBtn").addEventListener("click",async()=>{
 if(!currentAssessment){showMessage("Run a property assessment first.","warning");return;}
 const proposed={};
 simulatorFields.forEach(([key])=>proposed[key]=Number(document.getElementById("sim_"+key).value));
 const btn=document.getElementById("simulateBtn");btn.disabled=true;btn.textContent="Comparing…";
 try{
  const res=await fetch("/api/simulate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({baseline:currentAssessment,proposed})});
  const data=await res.json();if(!res.ok)throw new Error(data.detail||"Simulation failed");
  const out=document.getElementById("simOutput");
  const delta=data.score_change;
  const label=delta>0?`${delta} point improvement`:delta<0?`${Math.abs(delta)} point increase`:"No score change";
  const color=delta>0?"#267052":delta<0?"#bd5a4e":"#718079";
  out.innerHTML=`<div class="eyebrow">SCENARIO COMPARISON</div>
   <h3>Before vs proposed scenario</h3>
   <div class="sim-total"><div><small>BEFORE</small><b>${data.before.overall_score}</b><span>${data.before.overall_category}</span></div><div class="sim-arrow">→</div><div><small>PROPOSED</small><b>${data.after.overall_score}</b><span>${data.after.overall_category}</span></div></div>
   <div class="sim-change" style="color:${color}">${label}${delta>0?` · ${data.reduction_percent}% lower screening score`:''}</div>
   <div class="sim-hazards">${Object.keys(data.before.scores).map(k=>`<div><span>${k}</span><b>${data.before.scores[k]} → ${data.after.scores[k]}</b></div>`).join("")}</div>
   <p class="sub sim-small">${esc(data.disclaimer)}</p>`;
 }catch(err){showMessage(err.message,"error");}
 finally{btn.disabled=false;btn.innerHTML='Compare scenario <span>→</span>';}
});

async function openAssessment(id){
 const box=document.getElementById("historyList");
 box.setAttribute("aria-busy","true");
 try{
  const res=await fetch(`/api/assessments/${encodeURIComponent(id)}`);
  const data=await res.json();
  if(!res.ok) throw new Error(data.detail||"Could not open this assessment.");
  renderResult(data);
  document.querySelectorAll(".history-row").forEach(row=>row.classList.toggle("selected",row.dataset.id===String(id)));
  document.getElementById("results").scrollIntoView({behavior:"smooth",block:"start"});
 }catch(err){showMessage(err.message,"error");}
 finally{box.removeAttribute("aria-busy");}
}
async function loadHistory(){
 const box=document.getElementById("historyList");
 box.setAttribute("aria-busy","true");
 try{
  const res=await fetch("/api/assessments",{headers:{"Accept":"application/json"}});
  if(!res.ok) throw new Error(`History request failed (${res.status}).`);
  const rows=await res.json();
  if(!Array.isArray(rows)) throw new Error("Unexpected history response.");
  if(!rows.length){box.innerHTML='<p class="empty-state">No assessments saved yet. Run your first assessment above.</p>';return;}
  box.innerHTML=rows.map(r=>{
   const score=r.result?.overall_score ?? "—";
   const category=r.result?.overall_category ?? "Unclassified";
   const date=r.created_at?new Date(r.created_at).toLocaleString():"Date unavailable";
   return `<button type="button" class="history-row" data-id="${Number(r.id)}" aria-label="Open assessment ${Number(r.id)}"><span class="history-main"><b>${esc(r.property_name)}</b><small>${esc(r.location)} · ${esc(date)}</small></span><span class="history-meta"><strong class="history-score">${esc(score)}</strong><small>${esc(category)} risk · #${Number(r.id)}</small></span><span class="history-open">View →</span></button>`;
  }).join("");
  box.querySelectorAll(".history-row").forEach(row=>row.addEventListener("click",()=>openAssessment(row.dataset.id)));
 }catch(err){box.innerHTML=`<p class="empty-state">${esc(err.message)} Check that the SiteShield server is running, then refresh.</p>`;}
 finally{box.removeAttribute("aria-busy");}
}
function showMessage(message,type="info"){
 const node=document.getElementById("appMessage");
 if(!node) return alert(message);
 node.textContent=message;node.className=`app-message ${type}`;node.classList.remove("hidden");
 window.clearTimeout(showMessage.timer);showMessage.timer=window.setTimeout(()=>node.classList.add("hidden"),6000);
}
document.getElementById("refreshBtn").addEventListener("click",loadHistory);
document.getElementById("printBtn").addEventListener("click",()=>window.print());
loadHistory();
async function checkApi(){
 const badge=document.getElementById("apiStatus");
 try{const r=await fetch("/api/health");if(!r.ok) throw new Error();const d=await r.json();badge.innerHTML=`<i></i> ${esc(d.status)==="ok"?"API connected":"API status unknown"}`;badge.classList.add("online");}
 catch{badge.innerHTML="<i></i> API unavailable";badge.classList.add("offline");}
}
checkApi();
// Keep the sidebar navigation state in sync with the section in view.
const navLinks=[...document.querySelectorAll(".sidebar .nav")];
const navObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
 if(entry.isIntersecting){navLinks.forEach(link=>link.classList.toggle("active",link.hash===`#${entry.target.id}`));}
}),{rootMargin:"-20% 0px -65% 0px"});
["assessment","geo","history"].forEach(id=>{const section=document.getElementById(id);if(section)navObserver.observe(section);});

// Leaflet map lifecycle. Keep the map lazy-initialized so the page still works
// when the external map library is unavailable.
let siteMap = null;
let siteMarker = null;
let siteCoords = null;
function initSiteMap(){
  const container = document.getElementById('siteMap');
  if (!container) return null;
  if (siteMap) { setTimeout(() => siteMap.invalidateSize(), 100); return siteMap; }
  if (!window.L || typeof window.L.map !== 'function') {
    const status = document.getElementById('geoStatus');
    if (status) status.textContent = 'Map library could not load. Check your internet connection, then refresh. Location search may still work.';
    return null;
  }
  siteMap = window.L.map(container, { scrollWheelZoom: false }).setView([20.5937, 78.9629], 4);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(siteMap);
  setTimeout(() => siteMap.invalidateSize(), 150);
  return siteMap;
}

async function locateSite(){
 const query=document.getElementById('geoQuery').value.trim();
 const status=document.getElementById('geoStatus');
 const btn=document.getElementById('geoSearchBtn');
 if(!query){status.textContent='Enter a location first.';return;}
 btn.disabled=true;btn.textContent='Searching…';status.textContent='Looking up the location…';
 try{
  const url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(query);
  const response=await fetch(url,{headers:{'Accept':'application/json'}});
  if(!response.ok) throw new Error('Location service returned an error. Please try again later.');
  const results=await response.json();
  if(!results.length) throw new Error('No matching location found. Try adding the city, state and country.');
  const place=results[0], lat=Number(place.lat), lon=Number(place.lon);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)) throw new Error('The location service returned invalid coordinates.');
  siteCoords={lat,lon};initSiteMap();
  if(!siteMap) throw new Error('Map library is unavailable. Refresh the page or check your internet connection.');
  siteMap.setView([lat,lon],12);
  if(siteMarker) siteMarker.remove();
  siteMarker=L.marker([lat,lon]).addTo(siteMap).bindPopup(esc(place.display_name)).openPopup();
  document.getElementById('geoDetails').classList.remove('hidden');
  document.getElementById('geoDetails').innerHTML=`<div><span>LATITUDE</span><b>${lat.toFixed(5)}</b></div><div><span>LONGITUDE</span><b>${lon.toFixed(5)}</b></div><p>${esc(place.display_name)}</p>`;
  status.textContent='Location found. Map pin placed; retrieving nearby earthquake catalogue records.';
  await loadNearbyEarthquakes(lat,lon);
  setTimeout(()=>siteMap.invalidateSize(),150);
 }catch(err){status.textContent=err.message;}
 finally{btn.disabled=false;btn.textContent='Locate';}
}
async function loadNearbyEarthquakes(lat,lon){
 const status=document.getElementById('quakeStatus'), box=document.getElementById('quakeResults');
 status.textContent='Querying the USGS earthquake catalogue…';box.innerHTML='';
 const end=new Date(), start=new Date(Date.now()-30*24*60*60*1000);
 const params=new URLSearchParams({format:'geojson',starttime:start.toISOString(),endtime:end.toISOString(),latitude:String(lat),longitude:String(lon),maxradiuskm:'100',orderby:'time-desc',limit:'100'});
 try{
  const response=await fetch('https://earthquake.usgs.gov/fdsnws/event/1/query?'+params.toString());
  if(!response.ok) throw new Error('USGS catalogue is temporarily unavailable.');
  const data=await response.json(), events=data.features||[];
  if(!events.length){status.textContent='No catalogue events were returned within 100 km during the last 30 days.';return;}
  status.textContent=`${events.length} recorded event(s) returned within 100 km during the last 30 days.`;
  box.innerHTML=events.slice(0,8).map(event=>{
   const p=event.properties||{}, place=esc(p.place||'Location not specified');
   const magnitude=Number.isFinite(p.mag)?p.mag.toFixed(1):'—';
   const date=p.time?new Date(p.time).toLocaleString():'Date unavailable';
   const link=p.url?`<a href="${esc(p.url)}" target="_blank" rel="noopener">USGS event details ↗</a>`:'';
   return `<div class="quake-row"><div><b>M ${magnitude}</b><span>${place}</span></div><div><small>${date}</small>${link}</div></div>`;
  }).join('');
 }catch(err){status.textContent=err.message;}
}
document.getElementById('geoSearchBtn').addEventListener('click',locateSite);
document.getElementById('geoQuery').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();locateSite();}});
window.addEventListener('load',()=>{initSiteMap();});
