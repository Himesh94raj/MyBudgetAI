
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backup,csvPreview,empty,paise,quickAdd,restore,summary,validDay,validate} from './domain.mjs';
const when='2026-12-10';
const v1={entries:[{id:'inc',date:when,kind:'Income',memo:'Pay',cat:'Other',amount:10000},{id:'out',date:when,kind:'Expense',memo:'Swiggy',cat:'Food',amount:450}],limits:{'2026-12':{Food:3000}},goal:{name:'Laptop',target:2000,saved:500}};
test('Migrates v1, preserves money and goals, and round trips v2',()=>{
 const s=restore(JSON.stringify(v1)),m=summary(s,'2026-12',when);
 assert.equal(m.net,955000);assert.equal(m.room,255000);assert.equal(m.allowance,11590);
 assert.equal(s.goals[0].saved/s.goals[0].target,0.25);
 assert.deepEqual(restore(backup(s)),s);
});
test('Reserves unpaid bills and counts expenses outside budget categories',()=>{
 const s=restore(JSON.stringify(v1));
 s.bills=[{id:'phone',name:'Phone',date:'2026-12-15',amount:100000,paid:false},{id:'next',name:'Next month',date:'2027-01-01',amount:50000,paid:false}];
 s.entries.push({id:'trip',date:when,kind:'Expense',memo:'Metro',cat:'Transport',amount:5000});
 assert.equal(summary(s,'2026-12',when).allowance,6818);
 s.bills[0].paid=true;s.entries.push({id:'phone-exp',memo:'Phone',cat:'Bills',amount:100000,kind:'Expense',date:when});
 assert.equal(summary(s,'2026-12',when).allowance,6818);
});
test('Overspending floors at zero, and closed months have no daily allowance',()=>{
 const s=restore(JSON.stringify(v1));s.limits['2026-12'].Food=20000;
 assert.equal(summary(s,'2026-12',when).allowance,0);
 assert.equal(summary(s,'2026-12','2027-01-01').allowance,null);
 assert.equal(summary(empty(),'2026-12',when).allowance,null);
});
test('Parses amounts, relative dates and UPI drafts without keeping payment references',()=>{
 const now=new Date(2026,11,10,12);
 assert.deepEqual(quickAdd('Spent ₹450 on Swiggy yesterday',now),{memo:'Spent ₹450 on Swiggy yesterday',cat:'Food',kind:'Expense',date:'2026-12-09',amount:45000});
 assert.deepEqual(quickAdd('A/c 1234 debited INR 1,200.25 on 08/12/2026 by UPI ref 12345',now),{memo:'UPI payment',cat:'Other',kind:'Expense',date:'2026-12-08',amount:120025});
 assert.equal(quickAdd('bill on 2026-12-05',now).amount,null);
 assert.equal(paise('45.001'),null);assert.equal(validDay('2026-02-29'),false);
});
test('CSV handles quotes, CRLF, invalid rows and repeated uploads',()=>{
 const src='date,description,amount,type,category\r\n2026-12-10,"Chai, snacks",50.25,Expense,Food\r\n2026-12-10,"Chai, snacks",50.25,Expense,Food\r\n2026-02-30,Milk,50,Expense,Food\r\n';
 const out=csvPreview(src,[]);
 assert.equal(out[0].entry.memo,'Chai, snacks'); assert.equal(out[0].entry.amount,5025);
 assert.equal(out[0].duplicate,false);assert.equal(out[1].duplicate,true);assert.ok(out[2].error);
 assert.equal(csvPreview(src,[out[0].entry])[0].duplicate,true);
 assert.throws(()=>csvPreview('date,description,amount,type\n2026-12-10,"Chai',[]));
});
test('Rejects malformed and unsafe backups instead of partially restoring',()=>{
 const s=restore(JSON.stringify(v1));s.entries.push({...s.entries[0]});
 assert.throws(()=>validate(s));assert.throws(()=>restore('{"version":99}'));
 assert.throws(()=>validate({...empty(),limits:{'2026-13':{Food:100}}}));
});
