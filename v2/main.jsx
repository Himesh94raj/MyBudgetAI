
import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {backup,categories,csvPreview,day,empty,example,money,paise,quickAdd,restore,summary,uid,validate} from './domain.mjs';
import './style.css';

const PAGES=import.meta.env.MODE==='pages';
const LOCAL='mybudgetai-v2';
const TODAY=day(new Date());
const MONTH=TODAY.slice(0,7);
const TABS=[['Overview','◫'],['Transactions','⇅'],['Plan','◎'],['Settings','⚙']];
const initial=()=>{try{return validate(JSON.parse(localStorage.getItem(LOCAL))||empty());}catch{return empty();}};
const draft=()=>({memo:'',amount:'',date:TODAY,kind:'Expense',cat:'Other'});
const formattedDate=s=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
const monthTitle=s=>new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s+'-01T00:00:00Z'));
const moneyInput=(name='amount',min='.01')=><input name={name} type="number" min={min} max="999999999.99" step=".01" placeholder="0.00" required/>;
const field=(label,input)=><label>{label}{input}</label>;
const choices=(name,items,props={})=><select name={name} {...props}>{items.map(x=><option key={x}>{x}</option>)}</select>;
const dataOf=e=>{e.preventDefault();return new FormData(e.currentTarget);};
function download(name,text,type='application/json'){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function api(path,method='GET',data){
 let r;try{r=await fetch('/api/'+path,{method,headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});}
 catch{throw Error('Could not reach the account server. Your records were not changed.');}
 let json;try{json=await r.json();}catch{throw Error('Account server is unavailable. You can still use guest mode.');}
 if(!r.ok){const err=Error(typeof json.detail==='string'?json.detail:'Please check the fields and record limits.');err.status=r.status;throw err;}return json;
}
function Panel({title,sub,children,extra}){return <section className="panel"><div className="panel-head"><div><h2>{title}</h2>{sub&&<p>{sub}</p>}</div>{extra}</div>{children}</section>;}

function App(){
 const [data,setData]=useState(initial),[account,setAccount]=useState(null),[revision,setRevision]=useState(0),[tab,setTab]=useState('Overview'),[month,setMonth]=useState(MONTH);
 const [msg,setMsg]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(!PAGES),[demo,setDemo]=useState(false);
 const [entry,setEntry]=useState(draft),[phrase,setPhrase]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('All categories');
 const [csv,setCsv]=useState(null),[included,setIncluded]=useState({}),[imported,setImported]=useState(null),[authMode,setAuthMode]=useState('login'),[ai,setAi]=useState(''),[aiBusy,setAiBusy]=useState(false),[scenario,setScenario]=useState('');
 const lock=useRef(!PAGES), version=useRef(0);
 const info=summary(data,month,TODAY), last=info.rows.toSorted((a,b)=>b.date.localeCompare(a.date));
 const visible=last.filter(e=>(filter==='All categories'||e.cat===filter)&&[e.memo,e.cat,e.kind,e.date].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const shortSummary=info.total?('You spent '+money(info.spent)+' in '+monthTitle(month)+'. '+(info.room<0?money(-info.room)+' over budget after reserving bills.':money(info.room)+' remains after reserving '+money(info.reserve)+' for unpaid bills.')):('You spent '+money(info.spent)+' in '+monthTitle(month)+'. Set a category limit to see how much you can spend per day.');
 useEffect(()=>{if(PAGES)return;let active=true;(async()=>{try{const v=await api('state');if(active)updateAccount(v);}
 catch(e){if(active&&e.status!==401)setMsg('Guest mode is available. Account server did not respond.');}
 finally{if(active){lock.current=false;setBusy(false);}}})();return()=>{active=false;};},[]);
 function updateAccount(v){version.current++;setDemo(false);setAccount(v.email);setData(validate(v.data));setRevision(v.rev);setEntry(draft());setCsv(null);setIncluded({});setImported(null);setAi('');}
 function notify(text='',error=''){setMsg(text);setErr(error);}
 function switchTab(name){setTab(name);notify();}
 async function guard(fn){
  if(lock.current)return false;
  lock.current=true;setBusy(true);notify();
  try{await fn();return true;}catch(e){notify('',e.message);return false;}
  finally{lock.current=false;setBusy(false);}
 }
 async function save(next,note){return guard(async()=>{
  if(demo)throw Error('Sample data is read-only. Exit the sample to save your own records.');
  const value=validate(next);
  if(account){const v=await api('state','PUT',{rev:revision,data:value});setRevision(v.rev);}
  else localStorage.setItem(LOCAL,JSON.stringify(value));
  version.current++;setAi('');setData(value);notify(note);
 });}
 async function authenticate(e){
  const d=dataOf(e),password=d.get('password'),email=d.get('email');
  await guard(async()=>{await api(authMode,'POST',{email,password});updateAccount(await api('state'));notify('Signed in. Guest records stay separate until you choose to import them.');});
 }
 async function logOut(){await guard(async()=>{await api('logout','POST',{});version.current++;setAccount(null);setData(initial());setEntry(draft());setCsv(null);setIncluded({});setImported(null);setAi('');notify('Signed out.');});}
 function sample(){version.current++;if(demo){setData(initial());setDemo(false);}else{setData(example());setDemo(true);}setMonth(MONTH);setCsv(null);setImported(null);setAi('');setTab('Overview');notify();}
 function review(e){e.preventDefault();const item=quickAdd(phrase);setEntry({...item,amount:item.amount===null?'':String(item.amount/100)});notify('Check the amount, date, and category before saving.');}
 async function saveEntry(e){
  e.preventDefault();const n=paise(entry.amount);
  if(!n)return notify('','Enter a positive amount with up to two decimal places.');
  const item={...entry,memo:entry.memo.trim(),amount:n,id:entry.id||uid()};
  const rows=entry.id?data.entries.map(x=>x.id===entry.id?item:x):[...data.entries,item];
  if(await save({...data,entries:rows},entry.id?'Transaction updated.':'Transaction saved.')){setMonth(entry.date.slice(0,7));setEntry(draft());setPhrase('');}
 }
 function edit(e){setEntry({...e,amount:String(e.amount/100)});setTab('Transactions');notify('Editing '+e.memo+'.');window.scrollTo(0,0);}
 async function loadCsv(file){
  if(!file)return;
  try{
   if(file.size>1_000_000)throw Error('Choose a CSV under 1 MB.');
   const preview=csvPreview(await file.text(),data.entries);setCsv(preview);setIncluded(Object.fromEntries(preview.filter(x=>x.entry&&!x.duplicate).map(x=>[x.line,true])));notify('Preview ready. Possible duplicates are unchecked.');
  }catch(e){setCsv(null);notify('',e.message);}
 }
 async function applyCsv(){const add=csv.filter(x=>x.entry&&included[x.line]).map(x=>x.entry);if(await save({...data,entries:[...data.entries,...add]},'Imported '+add.length+' transactions.')){setMonth(add[0].date.slice(0,7));setCsv(null);}}
 async function readBackup(file){
  if(!file)return;try{if(file.size>3_000_000)throw Error('Choose a backup under 3 MB.');setImported(restore(await file.text()));notify('Backup validated. Nothing has changed yet.');}catch(e){setImported(null);notify('',e.message);}
 }
 function legacy(){
  try{const text=localStorage.getItem('mybudgetai-v1');if(!text)throw Error('No original MyBudgetAI records were found on this site. Use a backup from the original app.');setImported(restore(text));notify('Original records found. Nothing has changed yet.');}
  catch(e){setImported(null);notify('',e.message);}
 }
 function guestCopy(){setImported(initial());notify('Guest records are ready to review. Nothing has changed yet.');}
 async function explain(){
  const stamp=version.current;
  setAi(shortSummary);setAiBusy(true);
  let session;
  try{
   const model=window.LanguageModel;
   if(!model||!['available','downloadable','downloading'].includes(await model.availability()))return;
   session=await model.create();const text=await session.prompt('Summarize these computed budgeting figures in at most two sentences. Use only these figures. No recommendations or financial advice. '+shortSummary);
   if(version.current===stamp&&text.trim())setAi(text);
  }catch{/* Computed summary remains available. */}finally{session?.destroy();setAiBusy(false);}
 }
 function rowsView(rows,controls=false){return rows.length?<div className="rows">{rows.map(x=><div className="row" key={x.id}><div className={'badge '+x.kind.toLowerCase()}>{x.kind==='Income'?'↙':'↗'}</div><div className="row-desc"><b>{x.memo}</b><small>{x.cat} · {formattedDate(x.date)}</small></div><strong className={x.kind==='Income'?'positive':''}>{x.kind==='Income'?'+':'−'}{money(x.amount)}</strong>{controls&&<div className="row-buttons"><button disabled={busy||demo} type="button" onClick={()=>edit(x)}>Edit</button><button disabled={busy||demo} type="button" onClick={()=>{if(window.confirm('Remove this transaction?'))save({...data,entries:data.entries.filter(r=>r.id!==x.id)},'Transaction removed.');}}>Remove</button></div>}</div>)}</div>:<div className="empty">No transactions match this view.</div>;}
 function setEntryField(k){return {value:entry[k],onChange:e=>setEntry({...entry,[k]:e.target.value})};}
 return <div className="shell">
  <aside className="sidebar">
   <div className="brand"><span>₹</span><div><b>MyBudgetAI</b><small>MONTHLY MONEY PLANNER</small></div></div>
   <nav aria-label="Main navigation">{TABS.map(([name,icon])=><button key={name} aria-current={name===tab?'page':undefined} onClick={()=>switchTab(name)}><span aria-hidden>{icon}</span>{name}</button>)}</nav>
   <div className="privacy"><b>{demo?'Sample data':account?'Signed in':PAGES?'Live guest demo':'Guest mode'}</b><span>{demo?'No real records are shown.':account?'Saved to your account.':'Saved in this browser.'}</span>{!account&&<button disabled={busy} onClick={sample}>{demo?'Exit sample':'Try sample data'}</button>}</div>
  </aside>
  <main>
   <header className="page-head"><div><div className="eyebrow">YOUR MONEY, IN RUPEES</div><h1>{tab}</h1><p>{tab==='Overview'?'Know what’s left after the bills.':tab==='Transactions'?'Record, review and find your spending.':tab==='Plan'?'Give bills and savings a place in your month.':'Manage your account and move your records.'}</p></div><label className="month-label">Budget month<input type="month" min="1900-01" max="9999-12" value={month} onChange={e=>{if(e.target.value){version.current++;setMonth(e.target.value);setAi('');}}}/></label></header>
   {demo&&<div className="notice">You’re exploring a sample budget. Your records haven’t changed.</div>}
   {(msg||err)&&<div className={'notice '+(err?'error':'')} role={err?'alert':'status'}>{err||msg}</div>}
   {tab==='Overview'&&<>
    <div className="overview-top">
     <section className="hero"><div className="eyebrow">SPENDABLE PER DAY</div><div className="hero-number">{info.allowance===null?'—':money(info.allowance)}</div><p>{info.total?info.days?'Based on '+info.days+' days left in '+monthTitle(month)+'.':'This month has ended.':'Set a budget limit to calculate your allowance.'}</p><div className="hero-rule"></div><div className="formula"><div><small>Planned</small><b>{money(info.total)}</b></div><div><small>Spent</small><b>{money(info.spent)}</b></div><div><small>Bills set aside</small><b>{money(info.reserve)}</b></div></div>{info.total>0&&info.room<0&&<p className="warning">Short by {money(-info.room)} after bills.</p>}</section>
     <Panel title="Cash flow" sub={monthTitle(month)}><dl className="stats"><div><dt>Income</dt><dd>{money(info.income)}</dd></div><div><dt>Spent</dt><dd>{money(info.spent)}</dd></div><div><dt>Net cash flow</dt><dd>{money(info.net)}</dd></div></dl></Panel>
    </div>
    <div className="grid">
     <Panel title="Category budgets" sub="Actual expenses against your limits.">{Object.keys(info.limits).length?Object.entries(info.limits).map(([c,v])=><div className="bar-row" key={c}><div><span>{c}</span><b>{money(info.byCategory[c])} / {money(v)}</b></div><progress aria-label={c} className={info.byCategory[c]>v?'over':''} max={v} value={Math.min(v,info.byCategory[c])}/></div>):<div className="empty">Set your first monthly limit in Plan.</div>}</Panel>
     <Panel title="What if I spend more?" sub="Try a purchase without recording it.">{field('New expense (₹)',<input type="number" min="0" max="999999999.99" step=".01" placeholder="e.g. 500" value={scenario} onChange={e=>setScenario(e.target.value)}/>)}<p className="scenario">{info.allowance===null?'Set a current-month budget first.':paise(scenario)?money(Math.max(0,Math.floor((info.room-paise(scenario))/info.days)))+' per day after this purchase':money(info.allowance)+' per day at your current pace'}</p></Panel>
     <Panel title="Recent transactions" extra={<button type="button" onClick={()=>switchTab('Transactions')}>View all</button>}>{rowsView(last.slice(0,4))}</Panel>
     <Panel title="Monthly briefing" sub="Uses the month’s totals, not individual transactions."><p>{ai||shortSummary}</p><button disabled={aiBusy} onClick={explain}>{aiBusy?'Preparing…':'Explain with on-device AI'}</button><small className="muted">If your browser doesn’t support on-device AI, the calculated summary stays in place.</small></Panel>
    </div>
   </>}
   {tab==='Transactions'&&<>
    <div className="grid">
     <Panel title={entry.id?'Edit transaction':'Add a transaction'} sub="Enter a transaction or review a draft from plain text or a UPI message.">
      <form className="quick" onSubmit={review}><label className="sr-only" htmlFor="phrase">Transaction text</label><input maxLength="600" id="phrase" placeholder="Spent ₹450 on Swiggy yesterday" value={phrase} onChange={e=>setPhrase(e.target.value)} required/><button disabled={demo||busy}>Draft</button></form>
      <form className="form-grid" onSubmit={saveEntry}>
       {field('Description',<input maxLength="140" required {...setEntryField('memo')}/>)}
       {field('Amount (₹)',<input type="number" step=".01" min=".01" max="999999999.99" required {...setEntryField('amount')}/>)}
       {field('Date',<input type="date" required {...setEntryField('date')}/>)}
       {field('Type',choices('kind',['Expense','Income'],setEntryField('kind')))}
       {field('Category',choices('category',categories,setEntryField('cat')))}
       <div className="actions"><button className="primary" disabled={demo||busy}>{entry.id?'Save edit':'Save transaction'}</button>{entry.id&&<button type="button" onClick={()=>setEntry(draft())}>Cancel edit</button>}</div>
      </form>
     </Panel>
     <Panel title="Import transactions" sub="Use the template to map a bank export. Nothing is saved until you confirm.">
      <button type="button" onClick={()=>download('mybudgetai-template.csv','date,description,amount,type,category\n'+TODAY+',Sample grocery,550.00,Expense,Food\n','text/csv')}>Download CSV template</button>
      {field('Choose CSV',<input type="file" accept=".csv,text/csv" disabled={demo||busy} onChange={e=>{const f=e.target.files[0];e.target.value='';loadCsv(f);}}/>)}
      {csv&&<><div className="preview">{csv.length?csv.map(x=><div key={x.line}>{x.error?<span>Row {x.line}: {x.error}</span>:<label className="check"><input type="checkbox" checked={!!included[x.line]} onChange={e=>setIncluded({...included,[x.line]:e.target.checked})}/><span>{x.entry.date} · {x.entry.memo} · {money(x.entry.amount)}{x.duplicate?' · Possible duplicate':''}</span></label>}</div>):<p>No data rows.</p>}</div><button className="primary" disabled={busy||!csv.some(x=>x.entry&&included[x.line])} onClick={applyCsv}>Import selected</button></>}
     </Panel>
    </div>
    <Panel title="Transaction history" sub={monthTitle(month)}><div className="filters">{field('Search',<input value={query} placeholder="Merchant or description" onChange={e=>setQuery(e.target.value)}/>)}{field('Category',choices('filter',['All categories',...categories],{value:filter,onChange:e=>setFilter(e.target.value)}))}</div>{rowsView(visible,true)}</Panel>
   </>}
   {tab==='Plan'&&<div className="grid">
    <Panel title="Monthly limits" sub={'Set category limits for '+monthTitle(month)+'.'}>
     <form className="form-grid" onSubmit={async e=>{const d=dataOf(e),f=e.currentTarget;const limits={...data.limits,[month]:{...info.limits,[d.get('category')]:paise(d.get('amount'))}};if(await save({...data,limits},'Budget limit saved.'))f.reset();}}>
      {field('Category',choices('category',categories))}{field('Limit (₹)',moneyInput())}<button className="primary" disabled={demo||busy}>Save limit</button>
     </form>
     <div className="compact">{Object.entries(info.limits).map(([c,v])=><div key={c}><b>{c}</b><span>{money(v)}</span><button disabled={demo||busy} onClick={()=>{const limits={...info.limits};delete limits[c];save({...data,limits:{...data.limits,[month]:limits}},'Limit removed.');}}>Remove</button></div>)}</div>
    </Panel>
    <Panel title="Bills to set aside" sub="Unpaid bills reduce your allowance. Marking one paid also records the expense.">
     <form className="form-grid" onSubmit={async e=>{const d=dataOf(e),f=e.currentTarget,when=d.get('date');if(await save({...data,bills:[...data.bills,{id:uid(),name:d.get('name').trim(),date:when,amount:paise(d.get('amount')),paid:false}]},'Bill added.')){setMonth(when.slice(0,7));f.reset();}}}>
      {field('Bill name',<input name="name" maxLength="80" required/>)}{field('Amount (₹)',moneyInput())}{field('Due date',<input name="date" type="date" required defaultValue={TODAY}/>)}<button className="primary" disabled={demo||busy}>Add bill</button>
     </form>
     <div className="compact">{data.bills.filter(b=>b.date.startsWith(month)).toSorted((a,b)=>a.date.localeCompare(b.date)).map(b=><div key={b.id}><b>{b.name}<small>{formattedDate(b.date)} · {b.paid?'Paid':'Unpaid'}</small></b><span>{money(b.amount)}</span>{!b.paid&&<><button disabled={demo||busy} onClick={()=>{if(window.confirm('Record '+money(b.amount)+' paid today?'))save({...data,bills:data.bills.map(x=>x.id===b.id?{...x,paid:true}:x),entries:[...data.entries,{id:uid(),memo:b.name,date:TODAY,amount:b.amount,kind:'Expense',cat:'Bills'}]},'Bill marked paid and expense saved for today.');}}>Mark paid</button><button disabled={demo||busy} onClick={()=>{if(window.confirm('Remove this unpaid bill?'))save({...data,bills:data.bills.filter(x=>x.id!==b.id)},'Bill removed.');}}>Remove</button></>}</div>)}</div>
    </Panel>
    <Panel title="Savings goals" sub="Track progress separately from your spending budget.">
     <form className="form-grid" onSubmit={async e=>{const d=dataOf(e),f=e.currentTarget;if(await save({...data,goals:[...data.goals,{id:uid(),name:d.get('name').trim(),target:paise(d.get('amount')),saved:0}]},'Goal added.'))f.reset();}}>
      {field('Goal name',<input name="name" maxLength="80" required/>)}{field('Target (₹)',moneyInput())}<button className="primary" disabled={demo||busy}>Add goal</button>
     </form>
     {data.goals.map(g=><div className="goal" key={g.id}><b>{g.name}</b><p>{money(g.saved)} of {money(g.target)} · {Math.round(g.saved/g.target*100)}%</p><progress aria-label={g.name+' progress'} value={Math.min(g.saved,g.target)} max={g.target}/><form className="quick" onSubmit={e=>{const d=dataOf(e);const n=paise(d.get('saved'))||(Number(d.get('saved'))===0?0:null);save({...data,goals:data.goals.map(x=>x.id===g.id?{...x,saved:n}:x)},'Savings progress updated.');}}>{field('Total saved (₹)',<input name="saved" type="number" step=".01" min="0" max="999999999.99" defaultValue={g.saved/100} required/>)}<button disabled={demo||busy}>Update</button><button type="button" disabled={demo||busy} onClick={()=>{if(window.confirm('Delete this savings goal?'))save({...data,goals:data.goals.filter(x=>x.id!==g.id)},'Goal removed.');}}>Remove</button></form></div>)}
    </Panel>
   </div>}
   {tab==='Settings'&&<div className="grid">
    {PAGES?<Panel title="Guest demo" sub="This hosted version runs entirely in your browser."><p>Sign-in and cross-device sync require the MyBudgetAI server. You can use sample data or save guest records on this browser, then export a private backup.</p><a href="https://github.com/Himesh94raj/MyBudgetAI/tree/main/v2">Run the full app</a></Panel>:<Panel title="Account" sub="Guest records and account records are kept separate.">
     {account?<><p>Signed in as <b>{account}</b>.</p><div className="actions"><button disabled={busy} onClick={logOut}>Sign out</button><button disabled={busy} onClick={guestCopy}>Review guest records</button><button disabled={busy} onClick={()=>guard(async()=>{updateAccount(await api('state'));notify('Reloaded account records.');})}>Reload account</button></div></>:<form className="form-grid" onSubmit={authenticate}>{field('Email',<input name="email" type="email" maxLength="254" required autoComplete="email"/>)}{field('Password',<input name="password" type="password" minLength="12" maxLength="128" required autoComplete={authMode==='login'?'current-password':'new-password'}/>)}<small className="muted">Use at least 12 characters.</small><div className="actions"><button className="primary" disabled={busy||demo}>{authMode==='login'?'Sign in':'Create account'}</button><button type="button" disabled={busy||demo} onClick={()=>setAuthMode(authMode==='login'?'register':'login')}>{authMode==='login'?'Create an account':'Use existing account'}</button></div></form>}
    </Panel>}
    <Panel title="Backup and restore" sub="Download a private copy or review a backup before replacing anything.">
     <div className="actions"><button disabled={busy||demo} onClick={()=>download('mybudgetai-'+TODAY+'.json',backup(data))}>Export current records</button><button disabled={busy||demo} onClick={legacy}>Find original app records</button></div>
     {field('Choose JSON backup',<input type="file" accept=".json,application/json" disabled={busy||demo} onChange={e=>{const f=e.target.files[0];e.target.value='';readBackup(f);}}/>)}
     {imported&&<><p>{imported.entries.length} transactions, {Object.keys(imported.limits).length} budget months, {imported.goals.length} goals and {imported.bills.length} bills.</p><div className="actions"><button className="primary" disabled={busy} onClick={async()=>{if(window.confirm('Replace the current records with this backup?'))if(await save(imported,'Backup restored.'))setImported(null);}}>Replace current records</button><button disabled={busy} onClick={()=>setImported(null)}>Cancel</button></div></>}
    </Panel>
   </div>}
  </main>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
