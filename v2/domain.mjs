
export const categories=['Food','Transport','Shopping','Bills','Health','Other'];
export const empty=()=>({entries:[],limits:{},goals:[],bills:[]});
export const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export const money=p=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(p/100);
export const uid=()=>globalThis.crypto.randomUUID();
export function paise(value){
 const s=String(value).trim().replaceAll(',','');
 if(!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return null;
 const [r,p='']=s.split('.');
 const n=Number(r)*100+Number(p.padEnd(2,'0'));
 return n>0?n:null;
}
export function validDay(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))return false;
 const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;
}
const validMonth=s=>/^\d{4}-(0[1-9]|1[0-2])$/.test(s)&&!s.startsWith('0000');
const category=t=>categories[[/swiggy|zomato|lunch|food|dinner|grocery|coffee|chai/i,/uber|ola|bus|metro|train|fuel/i,/amazon|clothes|shopping/i,/electricity|rent|recharge|bill/i,/doctor|medicine|pharmacy/i].findIndex(r=>r.test(t))]||'Other';
export function quickAdd(text,now=new Date()){
 const clean=text.trim().replace(/\s+/g,' ');
 const marked=clean.match(/(?:₹|\b(?:inr|rs\.?)\s*)\s*(\d[\d,]*(?:\.\d{1,2})?)(?![\d.])/i);
 const iso=clean.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
 const afterVerb=clean.match(/^\s*(?:paid|spent|received|earned|salary)\s+(\d[\d,]*(?:\.\d{1,2})?)(?=\s|$)/i);
 const d=new Date(now);
 if(/\b(?:yesterday|kal)\b/i.test(clean))d.setDate(d.getDate()-1);
 const numericDate=clean.match(/\b(\d{2})[/-](\d{2})[/-](\d{4})\b/);
 const dateFromText=iso||(numericDate&&[numericDate[3],numericDate[2],numericDate[1]].join('-'));
 const paymentNotice=/\b(?:debited|credited)\b/i.test(clean)&&/\b(?:upi|a\/c|account|ref)\b/i.test(clean);
 const kind=/\b(?:salary|credited|received|earned)\b/i.test(clean)&&!/\b(?:debited|spent|paid)\b/i.test(clean)?'Income':'Expense';
 return {memo:paymentNotice?(kind==='Income'?'UPI receipt':'UPI payment'):clean.slice(0,140),cat:category(clean),kind,date:validDay(dateFromText)?dateFromText:day(d),amount:marked||afterVerb?paise((marked||afterVerb)[1]):null};
}
export function summary(s,month,today=day(new Date())){
 const rows=s.entries.filter(e=>e.date.startsWith(month));
 const income=rows.reduce((n,e)=>n+(e.kind==='Income'?e.amount:0),0);
 const spent=rows.reduce((n,e)=>n+(e.kind==='Expense'?e.amount:0),0);
 const limits=s.limits[month]||{};
 const byCategory=Object.fromEntries(categories.map(c=>[c,rows.reduce((n,e)=>n+(e.kind==='Expense'&&e.cat===c?e.amount:0),0)]));
 const total=Object.values(limits).reduce((a,b)=>a+b,0);
 const unpaid=s.bills.filter(b=>b.date.startsWith(month)&&!b.paid);
 const reserve=unpaid.reduce((n,b)=>n+b.amount,0);
 const days=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
 const left=month<today.slice(0,7)?0:month===today.slice(0,7)?days-Number(today.slice(8))+1:days;
 const room=total-spent-reserve;
 return {rows,income,spent,net:income-spent,limits,byCategory,total,reserve,unpaid,days:left,room,allowance:total&&left?Math.max(0,Math.floor(room/left)):null};
}
const amount=(n,zero=false)=>Number.isSafeInteger(n)&&n>=(zero?0:1)&&n<=99999999999;
const name=(s,max=140)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const sameIds=rows=>new Set(rows.map(e=>e.id)).size===rows.length;
export function validate(s){
 const e=s?.entries,g=s?.goals,b=s?.bills,l=s?.limits;
 if(!Array.isArray(e)||e.length>5000||!sameIds(e)||!e.every(r=>name(r?.id,80)&&name(r.memo)&&validDay(r.date)&&amount(r.amount)&&categories.includes(r.cat)&&['Expense','Income'].includes(r.kind)))throw Error('Invalid transactions in backup.');
 if(!Array.isArray(g)||g.length>100||!sameIds(g)||!g.every(r=>name(r?.id,80)&&name(r.name,80)&&amount(r.target)&&amount(r.saved,true)))throw Error('Invalid savings goals in backup.');
 if(!Array.isArray(b)||b.length>1000||!sameIds(b)||!b.every(r=>name(r?.id,80)&&name(r.name,80)&&amount(r.amount)&&validDay(r.date)&&typeof r.paid==='boolean'))throw Error('Invalid bills in backup.');
 if(!l||typeof l!=='object'||Array.isArray(l)||Object.keys(l).length>120||!Object.entries(l).every(([m,v])=>validMonth(m)&&v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>categories.includes(k)&&amount(n))))throw Error('Invalid budgets in backup.');
 return {entries:e.map(({id,memo,date,amount,cat,kind})=>({id,memo,date,amount,cat,kind})),goals:g.map(({id,name,target,saved})=>({id,name,target,saved})),bills:b.map(({id,name,date,amount,paid})=>({id,name,date,amount,paid})),limits:l};
}
export const backup=s=>JSON.stringify({format:'mybudgetai',version:2,data:s},null,2);
export function restore(raw){
 const x=JSON.parse(raw);
 if(x?.format==='mybudgetai'&&x.version===2)return validate(x.data);
 if(x?.format==='mybudgetai'&&x.version===1)return migrate(x.data);
 if(x&&typeof x==='object'&&'goal' in x&&'entries' in x&&'limits' in x)return migrate(x);
 throw Error('Not a supported MyBudgetAI backup.');
}
function migrate(x){
 return validate({entries:x.entries.map(r=>({...r,amount:paise(r.amount)})),limits:Object.fromEntries(Object.entries(x.limits).map(([m,c])=>[m,Object.fromEntries(Object.entries(c).map(([k,v])=>[k,paise(v)]))])),goals:x.goal?[{...x.goal,id:'v1-goal',target:paise(x.goal.target),saved:x.goal.saved===0?0:paise(x.goal.saved)}]:[],bills:[]});
}
function parseCsv(text){
 const out=[];let row=[],f='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){f+='"';i++;}else{quoted=false;closed=true;}}else f+=c;continue;}
  if(c===','||c==='\n'||c==='\r'){row.push(f);f='';closed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;out.push(row);row=[];}continue;}
  if(closed)throw Error('Invalid CSV: unexpected text after a closing quote.');
  if(c==='"'){if(f)throw Error('Invalid CSV quote.');quoted=true;}else f+=c;
 }
 if(quoted)throw Error('Unclosed CSV quote.');
 if(f||row.length||closed)out.push([...row,f]);
 return out.filter(r=>r.some(c=>c.trim()));
}
const fingerprint=e=>JSON.stringify([e.date,e.kind,e.amount,e.memo.trim().toLowerCase().replace(/\s+/g,' ')]);
export function csvPreview(text,existing){
 const [first,...rows]=parseCsv(text.replace(/^\uFEFF/,''));
 const head=first?.map(s=>s.trim().toLowerCase())||[];
 const needed=['date','description','amount','type'];
 if(new Set(head).size!==head.length||!needed.every(k=>head.includes(k)))throw Error('CSV needs date, description, amount, and type headers. Category is optional.');
 if(rows.length>1000)throw Error('Please import at most 1,000 rows at a time.');
 const seen=new Set(existing.map(fingerprint));
 return rows.map((r,i)=>{
  const col=k=>(r[head.indexOf(k)]||'').trim(),memo=col('description'),date=col('date'),n=paise(col('amount')),type=col('type').toLowerCase(),rawCat=col('category');
  const cat=categories.find(c=>c.toLowerCase()===rawCat.toLowerCase())||category(memo);
  if(r.length!==head.length||!validDay(date)||!name(memo)||!n||!['income','expense'].includes(type))return {line:i+2,error:'Check date, description, positive amount and type.'};
  const entry={id:uid(),memo,date,amount:n,cat,kind:type==='income'?'Income':'Expense'};
  const key=fingerprint(entry),duplicate=seen.has(key);seen.add(key);
  return {line:i+2,entry,duplicate};
 });
}
export function example(today=day(new Date())){
 const month=today.slice(0,7);
 return {entries:[{id:uid(),memo:'Internship stipend',date:month+'-01',kind:'Income',cat:'Other',amount:1800000},{id:uid(),memo:'Swiggy dinner',date:today,kind:'Expense',cat:'Food',amount:45000},{id:uid(),memo:'Metro top-up',date:today,kind:'Expense',cat:'Transport',amount:30000}],limits:{[month]:{Food:300000,Transport:200000,Bills:700000}},bills:[{id:uid(),name:'Phone and internet',date:month+'-28',amount:84900,paid:false}],goals:[{id:uid(),name:'Laptop fund',target:3000000,saved:850000}]};
}
