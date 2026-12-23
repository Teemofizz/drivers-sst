// Explicitly authorised sample history for sst-prueba only. Never changes live shift state or security rules.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { demoPlan } = require('./demo-plan.cjs');
function fieldsOf(data) {
 return Object.fromEntries(Object.entries(data).map(([k,v]) => [k,
  ['startedAt','endedAt'].includes(k) ? {timestampValue:new Date(v).toISOString().replace('.000Z','Z')} :
   typeof v === 'boolean' ? {booleanValue:v} : {stringValue:v}
 ]));
}
async function main() {
 const cli = process.env.FIREBASE_TOOLS_MODULE;
 if (!cli) throw new Error('FIREBASE_TOOLS_MODULE is required.');
 const {configstore}=require(path.join(cli,'lib/configstore'));
 const {getAccessToken}=require(path.join(cli,'lib/auth'));
 const s=require(path.join(cli,'lib/scopes'));
 const token=await getAccessToken(configstore.get('tokens')?.refresh_token,[s.OPENID,s.EMAIL,s.FIREBASE_PLATFORM,s.CLOUD_PLATFORM,s.CLOUD_PROJECTS_READONLY]);
 const headers={Authorization:`Bearer ${token.access_token}`,'Content-Type':'application/json'};
 const base='https://firestore.googleapis.com/v1/projects/drivers-sst/databases/(default)/documents';
 async function read(url) {
  const r=await fetch(url,{headers});
  if(r.status===404) return null;
  if(!r.ok) throw new Error(`Read failed: HTTP ${r.status}`);
  return r.json();
 }
 const account=JSON.parse(fs.readFileSync(path.join(__dirname,'../.local/cuentas-piloto.json'),'utf8')).find(a=>a.employeeId==='sst-prueba'&&a.role==='driver');
 assert.ok(account,'Missing authorised pilot account.');
 const profile=await read(`${base}/users/${account.uid}`);
 assert.equal(profile?.fields?.employeeId?.stringValue,'sst-prueba');
 assert.equal(profile.fields.role.stringValue,'driver');
 assert.equal(profile.fields.active.booleanValue,true);
 const sites=JSON.parse(fs.readFileSync(path.join(__dirname,'../config/attendance-sites.json'),'utf8'));
 const plan=demoPlan(Date.now(),account,sites);
 const response=await fetch(`${base}:runQuery`,{method:'POST',headers,body:JSON.stringify({structuredQuery:{from:[{collectionId:'shifts'}],where:{fieldFilter:{field:{fieldPath:'uid'},op:'EQUAL',value:{stringValue:account.uid}}}}})});
 if(!response.ok) throw new Error(`Cannot inspect existing shifts: HTTP ${response.status}`);
 const existing=(await response.json()).flatMap(r=>r.document?[r.document]:[]);
 const writes=[];
 for(const sample of plan) {
  const {id,...data}=sample;
  const expected=fieldsOf(data);
  const found=existing.find(d=>d.name.endsWith(`/shifts/${id}`));
  if(found) { assert.deepEqual(found.fields,expected,`Existing sample ${id} differs; it was not changed.`); continue; }
  for(const d of existing.filter(d=>d.fields.demo?.booleanValue!==true)) {
   const start=Date.parse(d.fields.startedAt.timestampValue);
   const end=d.fields.endedAt?.timestampValue?Date.parse(d.fields.endedAt.timestampValue):Infinity;
   if(start<sample.endedAt && end>sample.startedAt) throw new Error('Sample would overlap real attendance; stopped without changes.');
  }
  writes.push({update:{name:`projects/drivers-sst/databases/(default)/documents/shifts/${id}`,fields:expected},currentDocument:{exists:false}});
 }
 if(writes.length) {
  const r=await fetch(`${base}:commit`,{method:'POST',headers,body:JSON.stringify({writes})});
  if(!r.ok) throw new Error(`Atomic demo creation failed: HTTP ${r.status}`);
 }
 for(const {id,...data} of plan) {
  assert.deepEqual((await read(`${base}/shifts/${id}`)).fields,fieldsOf(data));
  console.log(`DEMO ${id}: ${(data.endedAt-data.startedAt)/3600000} h; verified.`);
 }
 const after=await read(`${base}/users/${account.uid}`);
 assert.deepEqual(after.fields,profile.fields,'Pilot profile changed during seed; inspect concurrent attendance.');
 console.log(`Verified ${plan.length} labelled samples, 27 h 30 min. No live shift state, GPS, accounts or rules were changed.`);
}
main().catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
