const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, setDoc, getDoc, getDocs, collection, query, where, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp } = require('firebase/firestore');
let env;
const geo = { latitude:18.04, longitude:-63.11, accuracy:10, ageMs:1000, mock:false };
const site = { name:'Aeropuerto', latitude:18.04, longitude:-63.11, radiusMeters:150, enabled:true };
const rid = 'request-test-00000000000001';
const profile = { name:'Chofer Uno', employeeId:'sst-001', role:'driver', active:true, openShift:null };
function driver(uid='driver-one') { return env.authenticatedContext(uid).firestore(); }
function admin() { return env.authenticatedContext('admin-one',{admin:true}).firestore(); }
async function seed(path,data) { return env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(),path),data)); }
before(async () => {
 env=await initializeTestEnvironment({projectId:'demo-sst-spark',firestore:{host:'127.0.0.1',port:8080,rules:fs.readFileSync('../firestore.rules','utf8')}});
});
after(async () => { if(env) await env.cleanup(); });
beforeEach(async () => {
 await env.clearFirestore();
 await seed('users/driver-one',profile);
 await seed('users/driver-two',{...profile,employeeId:'sst-002'});
 await seed('users/admin-one',{name:'Admin',employeeId:'admin-sst',role:'admin',active:true,openShift:null});
 await seed('sites/airport',site);
});
function entry(db,{id='shift-one',request=rid,position=geo,startedAt=serverTimestamp(),userExtra={},shiftExtra={},receiptExtra={},siteId='airport',siteName='Aeropuerto'}={}) {
 const b=writeBatch(db);
 b.set(doc(db,`shifts/${id}`),{uid:'driver-one',employeeId:'sst-001',name:'Chofer Uno',startedAt,endedAt:null,entrySite:siteName,entrySiteId:siteId,entryPosition:position,entryRequestId:request,...shiftExtra});
 b.update(doc(db,'users/driver-one'),{openShift:id,lastPunchAt:serverTimestamp(),lastRequestId:request,...userExtra});
 b.set(doc(db,`users/driver-one/receipts/${request}`),{action:'IN',at:serverTimestamp(),shiftId:id,site:siteName,...receiptExtra});
 return b.commit();
}
async function openShift() {
 await seed('users/driver-one',{...profile,openShift:'shift-one',lastPunchAt:Timestamp.fromMillis(Date.now()-60000),lastRequestId:'old-request-0000000000000'});
 await seed('shifts/shift-one',{uid:'driver-one',employeeId:'sst-001',name:'Chofer Uno',startedAt:Timestamp.fromMillis(Date.now()-3600000),endedAt:null,entrySite:'Aeropuerto',entrySiteId:'airport',entryPosition:geo,entryRequestId:'old-request-0000000000000'});
}
function exit(db,{position=geo,extra={}}={}) {
 const b=writeBatch(db);
 b.update(doc(db,'shifts/shift-one'),{endedAt:serverTimestamp(),exitSite:'Aeropuerto',exitSiteId:'airport',exitPosition:position,exitRequestId:rid,...extra});
 b.update(doc(db,'users/driver-one'),{openShift:null,lastPunchAt:serverTimestamp(),lastRequestId:rid});
 b.set(doc(db,`users/driver-one/receipts/${rid}`),{action:'OUT',at:serverTimestamp(),shiftId:'shift-one',site:'Aeropuerto'});
 return b.commit();
}
test('valid entry atomically creates shift, state and immutable receipt',async()=>{
 const db=driver(); await assertSucceeds(entry(db));
 const r=(await getDoc(doc(db,`users/driver-one/receipts/${rid}`))).data();
 assert.equal(r.action,'IN'); assert.ok(r.at instanceof Timestamp);
 assert.equal((await getDoc(doc(db,'users/driver-one'))).data().openShift,'shift-one');
});
test('valid exit closes an existing shift with a server timestamp',async()=>{await openShift(); const db=driver(); await assertSucceeds(exit(db)); assert.equal((await getDoc(doc(db,'users/driver-one'))).data().openShift,null);});
test('unauthenticated clients cannot read or mark',async()=>{const db=env.unauthenticatedContext().firestore(); await assertFails(getDoc(doc(db,'users/driver-one'))); await assertFails(entry(db));});
test('an authenticated user without a provisioned profile has no data access',async()=>{const db=driver('unknown'); await assertFails(getDocs(collection(db,'sites'))); await assertFails(setDoc(doc(db,'users/unknown'),profile));});
test('driver cannot read another driver or the fleet',async()=>{await entry(driver()); await assertFails(getDoc(doc(driver('driver-two'),'shifts/shift-one'))); await assertFails(getDocs(collection(driver(),'users'))); await assertFails(getDocs(collection(driver(),'shifts')));});
test('driver history query is restricted by UID; admin can read fleet',async()=>{await entry(driver()); await assertSucceeds(getDocs(query(collection(driver(),'shifts'),where('uid','==','driver-one')))); await assertSucceeds(getDocs(collection(admin(),'shifts')));});
test('a custom admin claim also needs an active admin profile',async()=>{await assertFails(getDocs(collection(env.authenticatedContext('driver-one',{admin:true}).firestore(),'users'))); await assertFails(getDocs(collection(driver('admin-one'),'users')));});
test('only an active administrator can read and change a private hourly rate', async () => {
 const path = 'users/driver-one/paySettings/current';
 const rate = { hourlyRateCents: 2050, currency: 'USD', updatedAt: serverTimestamp(), updatedBy: 'admin-one' };
 const adminRef = doc(admin(), path);
 await assertSucceeds(setDoc(adminRef, rate));
 assert.equal((await assertSucceeds(getDoc(adminRef))).data().hourlyRateCents, 2050);
 for (const db of [driver(), driver('driver-two'), driver('admin-one'), env.unauthenticatedContext().firestore()]) {
   await assertFails(getDoc(doc(db, path)));
   await assertFails(setDoc(doc(db, path), rate));
   await assertFails(deleteDoc(doc(db, path)));
 }
 await assertFails(setDoc(adminRef, { ...rate, hourlyRateCents: -1 }));
 await assertFails(setDoc(adminRef, { ...rate, hourlyRateCents: 1.5 }));
 await assertFails(setDoc(adminRef, { ...rate, currency: 'EUR' }));
 await assertFails(setDoc(doc(admin(), 'users/admin-one/paySettings/current'), rate));
 await assertSucceeds(setDoc(adminRef, { ...rate, hourlyRateCents: 0, currency: 'XCG' }));
 await assertSucceeds(deleteDoc(adminRef));
});
test('driver cannot change own role, identity or active flag',async()=>{for(const change of [{role:'admin'},{employeeId:'hacked'},{active:false}])await assertFails(updateDoc(doc(driver(),'users/driver-one'),change));});
test('forged clock time and invented duration fields are rejected',async()=>{await assertFails(entry(driver(),{startedAt:Timestamp.fromMillis(Date.now()-86400000)})); await assertFails(entry(driver(),{shiftExtra:{minutes:480}}));});
test('no entry outside geofence or when accuracy circle crosses boundary',async()=>{await assertFails(entry(driver(),{position:{...geo,latitude:19}})); await assertFails(entry(driver(),{position:{...geo,latitude:18.0413,accuracy:20}}));});
test('rejects mock, stale, negative-age and imprecise GPS',async()=>{for(const p of [{mock:true},{ageMs:30001},{ageMs:-1},{accuracy:51},{accuracy:0}]) await assertFails(entry(driver(),{position:{...geo,...p}}));});
test('disabled and unapproved sites reject attendance',async()=>{await seed('sites/airport',{...site,enabled:false}); await assertFails(entry(driver())); await seed('sites/other',site); await assertFails(entry(driver(),{siteId:'other'}));});
test('shift, state and receipt must all change together',async()=>{
 const db=driver();
 await assertFails(updateDoc(doc(db,'users/driver-one'),{openShift:'fake',lastPunchAt:serverTimestamp(),lastRequestId:rid}));
 await assertFails(setDoc(doc(db,`users/driver-one/receipts/${rid}`),{action:'IN',at:serverTimestamp(),shiftId:'fake',site:'Aeropuerto'}));
});
test('second entry cannot create overlapping shifts',async()=>{await openShift(); await assertFails(entry(driver(),{id:'another-shift'}));});
test('30 second cooldown rejects an accidental immediate exit',async()=>{await entry(driver()); await assertFails(exit(driver()));});
test('an exit cannot rewrite entry time or identity',async()=>{await openShift(); await assertFails(exit(driver(),{extra:{startedAt:serverTimestamp()}})); await assertFails(exit(driver(),{extra:{employeeId:'sst-002'}}));});
test('receipts cannot be edited and shifts cannot be deleted',async()=>{await entry(driver()); await assertFails(updateDoc(doc(driver(),`users/driver-one/receipts/${rid}`),{site:'Fake'})); await assertFails(deleteDoc(doc(driver(),'shifts/shift-one')));});
test('closed shifts cannot be closed again or rewritten',async()=>{await openShift(); await exit(driver()); await assertFails(exit(driver()));});
test('deactivated drivers cannot mark or access history',async()=>{await assertSucceeds(updateDoc(doc(admin(),'users/driver-one'),{active:false,updatedAt:serverTimestamp(),updatedBy:'admin-one'})); await assertFails(entry(driver())); await assertFails(getDocs(query(collection(driver(),'shifts'),where('uid','==','driver-one'))));});
test('active users can read approved locations but no app user can change them', async () => {
 for (const db of [driver(), admin()]) {
  await assertSucceeds(getDoc(doc(db, 'sites/airport')));
  await assertFails(setDoc(doc(db, 'sites/plantation'), site));
  await assertFails(updateDoc(doc(db, 'sites/airport'), { radiusMeters: 250 }));
  await assertFails(deleteDoc(doc(db, 'sites/airport')));
 }
});
test('admin creates a driver with an atomic unique employee ID reservation',async()=>{
 const db=admin(); const b=writeBatch(db);
 b.set(doc(db,'employeeIds/sst-003'),{uid:'new-driver'}); b.set(doc(db,'users/new-driver'),{...profile,employeeId:'sst-003'});
 await assertSucceeds(b.commit());
 await assertFails(setDoc(doc(db,'users/bad-driver'),{...profile,employeeId:'sst-003',role:'admin'}));
 await assertFails(setDoc(doc(db,'employeeIds/sst-003'),{uid:'other-driver'}));
});
test('clock gets server time; driver cannot forge it',async()=>{const ref=doc(driver(),'users/driver-one/clock/now');await assertSucceeds(setDoc(ref,{at:serverTimestamp()}));await assertFails(setDoc(ref,{at:Timestamp.fromMillis(Date.now()-86400000)}));});

test('drivers cannot create sample shifts or label live attendance as demo',async()=>{
 await assertFails(entry(driver(),{shiftExtra:{demo:true}}));
 await assertFails(entry(driver(),{shiftExtra:{endedAt:Timestamp.fromMillis(Date.now()-3600000),demo:true}}));
});
test('historical demo shifts are readable by owner but immutable to app clients',async()=>{
 await seed('shifts/sample',{uid:'driver-one',employeeId:'sst-001',name:'Chofer Uno',startedAt:Timestamp.fromMillis(Date.now()-172800000),endedAt:Timestamp.fromMillis(Date.now()-144000000),demo:true});
 await assertSucceeds(getDoc(doc(driver(),'shifts/sample')));
 await assertFails(getDoc(doc(driver('driver-two'),'shifts/sample')));
 await assertFails(updateDoc(doc(driver(),'shifts/sample'),{demo:false}));
 await assertFails(updateDoc(doc(admin(),'shifts/sample'),{demo:false}));
});

function manage(changes,uid='driver-one',db=admin()) {
 return updateDoc(doc(db,`users/${uid}`),{updatedAt:serverTimestamp(),updatedBy:'admin-one',...changes});
}
test('admin edits driver name and toggles access with attribution',async()=>{
 await assertSucceeds(manage({name:'Updated Driver',active:false}));
 assert.equal((await getDoc(doc(admin(),'users/driver-one'))).data().name,'Updated Driver');
 await assertSucceeds(manage({active:true}));
 await assertSucceeds(getDocs(query(collection(driver(),'shifts'),where('uid','==','driver-one'))));
});
test('admin removes a driver without deleting work history or allowing reactivation',async()=>{
 await seed('shifts/past',{uid:'driver-one',startedAt:Timestamp.fromMillis(Date.now()-86400000),endedAt:Timestamp.fromMillis(Date.now()-80000000)});
 await assertSucceeds(manage({active:false,deletedAt:serverTimestamp(),deletedBy:'admin-one'}));
 await assertFails(getDocs(query(collection(driver(),'shifts'),where('uid','==','driver-one'))));
 await assertSucceeds(getDoc(doc(admin(),'shifts/past')));
 await assertFails(manage({active:true}));
 await assertFails(deleteDoc(doc(admin(),'users/driver-one')));
});
test('admin cannot remove or suspend a driver with an open shift',async()=>{
 await openShift();
 await assertFails(manage({active:false}));
 await assertFails(manage({active:false,deletedAt:serverTimestamp(),deletedBy:'admin-one'}));
 await assertSucceeds(manage({name:'Updated While Working'}));
});
test('driver management cannot change IDs roles live shift state or administrator profiles',async()=>{
 for(const change of [{role:'admin'},{employeeId:'changed'},{openShift:'fake'},{lastPunchAt:serverTimestamp()}]) await assertFails(manage(change));
 await assertFails(manage({name:'Other Admin'},'admin-one'));
 await seed('users/admin-two',{name:'Other Admin',employeeId:'other-admin',role:'admin',active:true,openShift:null});
 await assertFails(manage({active:false},'admin-two'));
});
test('driver management refuses missing or forged attribution and bad names',async()=>{
 await assertFails(updateDoc(doc(admin(),'users/driver-one'),{name:'No Audit'}));
 await assertFails(manage({updatedBy:'driver-one',name:'Forged'}));
 await assertFails(manage({updatedAt:Timestamp.fromMillis(1),name:'Old Audit'}));
 for(const name of ['x','a'.repeat(101)]) await assertFails(manage({name}));
 await assertFails(manage({active:false,deletedAt:serverTimestamp(),deletedBy:'driver-one'}));
});
test('a driver cannot edit suspend or remove any driver profile',async()=>{
 for(const uid of ['driver-one','driver-two']) for(const change of [{name:'Edited'},{active:false},{active:false,deletedAt:serverTimestamp(),deletedBy:'driver-one'}]) await assertFails(manage(change,uid,driver()));
});
test('password action audit is administrator only immutable and never accepts passwords',async()=>{
 const path='users/driver-one/adminActions/operation-one';
 const valid={action:'PASSWORD_RESET',actorUid:'admin-one',targetUid:'driver-one',at:serverTimestamp()};
 await assertFails(setDoc(doc(driver(),path),valid));
 await assertFails(setDoc(doc(admin(),path),{...valid,password:'must-not-be-stored'}));
 await assertFails(setDoc(doc(admin(),path),{...valid,actorUid:'forged'}));
 await assertSucceeds(setDoc(doc(admin(),path),valid));
 await assertSucceeds(getDoc(doc(admin(),path)));
 await assertFails(getDoc(doc(driver(),path)));
 await assertFails(updateDoc(doc(admin(),path),{action:'CHANGED'}));
 await assertFails(deleteDoc(doc(admin(),path)));
});

const approvedSites = JSON.parse(fs.readFileSync('../config/attendance-sites.json', 'utf8'));
for (const approved of approvedSites) {
 test(`accepts the center of ${approved.id} with the configured ${approved.radiusMeters} m radius`, async () => {
  const {id,name,latitude,longitude,radiusMeters,enabled}=approved;
  await seed(`sites/${id}`,{name,latitude,longitude,radiusMeters,enabled});
  await assertSucceeds(entry(driver(),{siteId:id,siteName:name,position:{...geo,latitude,longitude}}));
 });
 test(`rejects attendance outside the user-provided ${approved.id} area`, async () => {
  const {id,name,latitude,longitude,radiusMeters,enabled}=approved;
  await seed(`sites/${id}`,{name,latitude,longitude,radiusMeters,enabled});
  await assertFails(entry(driver(),{siteId:id,siteName:name,position:{...geo,latitude:latitude+0.01,longitude}}));
 });
}
