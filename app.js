"use strict";
const $=id=>document.getElementById(id);
const cats=["Food","Transport","Shopping","Bills","Health","Other"];
const localDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const today=()=>localDay(new Date());
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
const key="mybudgetai-v1";
const read=()=>JSON.parse(localStorage.getItem(key)||'{"entries":[],"limits":{},"goal":null}');
function change(fn){try{const state=read();fn(state);localStorage.setItem(key,JSON.stringify(state));draw();return true}catch{ $("message").textContent="Could not save. Check browser storage permissions.";return false}}
function add(tag,text,parent){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
for(const id of ["category","bucket"]) cats.forEach(c=>$(id).add(new Option(c)));
$("month").value=today().slice(0,7);
function draw(){
 const s=read(),month=$("month").value,rows=s.entries.filter(x=>x.date.startsWith(month));
 const total=kind=>rows.filter(x=>x.kind===kind).reduce((a,x)=>a+x.amount,0);
 const income=total("Income"),expense=total("Expense");
 $("metrics").replaceChildren();
 for(const [label,value] of [["Income",income],["Spent",expense],["Net cash flow",income-expense]]){
 const box=add("div",label,$("metrics"));box.className="metric";add("b",money(value),box)}
 $("limits").replaceChildren();
 for(const [cat,limit] of Object.entries(s.limits[month]||{})){
 const used=rows.filter(x=>x.kind==="Expense"&&x.cat===cat).reduce((a,x)=>a+x.amount,0);
 add("p",cat+" · "+money(Math.abs(limit-used))+(used>limit?" over budget":" remaining"),$("limits"))}
 const g=s.goal;
 $("progress").textContent=g?g.name+" · "+money(g.saved)+" of "+money(g.target)+" · "+Math.round(g.saved/g.target*100)+"%":"";
 if(g){$("goalname").value=g.name;$("target").value=g.target;$("saved").value=g.saved}
 const limits=s.limits[month]||{};
 const planned=Object.values(limits).reduce((a,b)=>a+b,0);
 const tracked=rows.filter(x=>x.kind==="Expense"&&Object.hasOwn(limits,x.cat)).reduce((a,x)=>a+x.amount,0);
 const remaining=planned-tracked;
 const [year,m]=month.split("-").map(Number);
 const days=new Date(year,m,0).getDate();
 const currentMonth=today().slice(0,7);
 const left=month<currentMonth?0:month===currentMonth?days-new Date().getDate()+1:days;
 $("brief").textContent=planned ? "Across your budgeted categories, "+money(Math.abs(remaining))+(remaining<0?" over budget.":" remains.")+(left&&remaining>0?" Spread evenly across "+left+" days, that is "+money(remaining/left)+" per day.":"") : "Set a category limit to see your remaining daily spending allowance.";
 $("answer").textContent="";
 $("entries").replaceChildren();
 if(!rows.length)add("p","No transactions for this month.",$("entries"));
 for(const x of rows.sort((a,b)=>b.date.localeCompare(a.date))){
 const row=add("div","",$("entries"));row.className="row";add("span",x.date+" · "+x.memo+" · "+x.cat,row);add("b",(x.kind==="Income"?"+":"−")+money(x.amount),row);
 add("button","Remove",row).onclick=()=>{if(confirm("Remove this transaction?"))change(s=>s.entries=s.entries.filter(e=>e.id!==x.id))}}
}
$("parse").onsubmit=e=>{
 e.preventDefault();const t=$("phrase").value.trim();
 const match=t.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i)||t.match(/\b([\d,]+(?:\.\d{1,2})?)\b/);
 const d=new Date();if(/yesterday/i.test(t))d.setDate(d.getDate()-1);
 $("date").value=localDay(d);$("amount").value=match?Number(match[1].replaceAll(",","")):"";
 $("memo").value=t.slice(0,100);$("kind").value=/salary|received|earned|income/i.test(t)?"Income":"Expense";
 const rules=[/swiggy|zomato|lunch|food|dinner|grocery|coffee/i,/uber|ola|bus|metro|train|fuel/i,/amazon|clothes|shopping/i,/electricity|rent|recharge|bill/i,/doctor|medicine|pharmacy/i];
 $("category").value=cats[rules.findIndex(r=>r.test(t))]||"Other";$("review").hidden=false;$("message").textContent="Review the details before saving."};
$("review").onsubmit=e=>{e.preventDefault();const entry={id:crypto.randomUUID(),date:$("date").value,kind:$("kind").value,memo:$("memo").value,amount:Number($("amount").value),cat:$("category").value};$("month").value=entry.date.slice(0,7);if(change(s=>s.entries.push(entry))){$("review").hidden=true;$("phrase").value="";$("message").textContent="Transaction saved."}};
$("budget").onsubmit=e=>{e.preventDefault();change(s=>(s.limits[$("month").value]??={})[$("bucket").value]=Number($("limit").value))};
$("goal").onsubmit=e=>{e.preventDefault();change(s=>s.goal={name:$("goalname").value,target:Number($("target").value),saved:Number($("saved").value)})};
$("month").onchange=()=>{if(!$("month").value)$("month").value=today().slice(0,7);draw()};
window.addEventListener("storage",draw);draw();

$("explain").onclick=async()=>{
 const button=$("explain"), output=$("answer");
 const snapshot=() => [$("month").value,$("metrics").innerText,$("limits").innerText,$("brief").textContent].join("\n");
 const facts=snapshot();
 let session;
 try{
   button.disabled=true;
   const model=globalThis.LanguageModel;
   if(!model || await model.availability()==="unavailable"){
     output.textContent="On-device AI is unavailable in this browser. Your monthly briefing is shown above.";
     return;
   }
   output.textContent="Preparing the browser model. The first use may download it.";
   session=await model.create();
   const summary=await session.prompt("Describe these monthly budgeting totals in two short sentences. Only use the numbers supplied. Do not give investment advice.\n"+facts);
   if(snapshot()===facts)output.textContent=summary;
 }catch{output.textContent="The browser model could not generate a summary. Your monthly briefing is available above."}
 finally{session?.destroy();button.disabled=false}
};
