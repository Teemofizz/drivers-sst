const {test}=require('node:test');
const assert=require('node:assert/strict');
const {demoPlan}=require('../scripts/demo-plan.cjs');
const {dayKey,dayBounds,overlapMinutes}=require('./domain.cjs');
const sites=require('../config/attendance-sites.json');
const account={uid:'pilot',employeeId:'sst-prueba',name:'Pilot',role:'driver'};
const now=Date.parse('2026-12-19T02:00:00Z'); // still December 18 in Saint Maarten
test('demo dates use island time, stay historical and leave the live shift state untouched',()=>{
 const rows=demoPlan(now,account,sites);
 const [today]=dayBounds(dayKey(now));
 assert.equal(rows.length,4);
 assert.ok(rows.every(r=>r.endedAt<today && r.demo===true && r.uid==='pilot'));
 assert.equal(rows.reduce((n,r)=>n+(r.endedAt-r.startedAt)/60000,0),1650);
 assert.equal(new Set(rows.map(r=>r.id)).size,4);
 for(const r of rows) for(const key of ['entryPosition','exitPosition','openShift','lastPunchAt']) assert.equal(key in r,false);
 assert.deepEqual(demoPlan(now,account,sites),rows,'Repeating a seed on the same day must have stable IDs');
});
test('demo overnight sample splits into one hour and two hours',()=>{
 const overnight=demoPlan(now,account,sites).find(r=>dayKey(r.startedAt)!==dayKey(r.endedAt));
 assert.ok(overnight);
 assert.equal(overlapMinutes(overnight,...dayBounds(dayKey(overnight.startedAt)),now),60);
 assert.equal(overlapMinutes(overnight,...dayBounds(dayKey(overnight.endedAt)),now),120);
});
test('demo tool refuses any account other than the authorised pilot driver',()=>{
 assert.throws(()=>demoPlan(now,{...account,employeeId:'sst-001'},sites));
 assert.throws(()=>demoPlan(now,{...account,role:'admin'},sites));
});
