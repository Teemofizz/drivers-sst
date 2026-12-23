// Checks the real Spark project with the two explicitly authorized pilot accounts.
// Does not create attendance, sites, accounts or billable services.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { initializeApp, deleteApp } = require('firebase/app');
const { getAuth, signInWithEmailAndPassword, signOut } = require('firebase/auth');
const { getFirestore, doc, getDoc, getDocs, collection, query, where, orderBy, limit, setDoc, serverTimestamp, terminate } = require('firebase/firestore');
async function main() {
 const configuration = JSON.parse(fs.readFileSync('../app/google-services.json','utf8'));
 const accounts = JSON.parse(fs.readFileSync('../.local/cuentas-piloto.json','utf8'));
 const config = { apiKey:configuration.client[0].api_key[0].current_key, appId:configuration.client[0].client_info.mobilesdk_app_id, projectId:configuration.project_info.project_id };
 assert.equal(config.projectId,'drivers-sst');
 for (const a of accounts) {
  const app=initializeApp(config,`smoke-${a.role}`); const auth=getAuth(app); const db=getFirestore(app);
  try {
   const {user}=await signInWithEmailAndPassword(auth,`${a.employeeId}@drivers.sst.invalid`,a.password);
   const profile=(await getDoc(doc(db,`users/${user.uid}`))).data();
   assert.equal(profile.employeeId,a.employeeId); assert.equal(profile.active,true); assert.equal(profile.role,a.role);
   const token=await user.getIdTokenResult();
   if(a.role==='admin') assert.equal(token.claims.admin,true);
   await setDoc(doc(db,`users/${user.uid}/clock/now`),{at:serverTimestamp()});
   assert.ok((await getDoc(doc(db,`users/${user.uid}/clock/now`))).data().at);
   const shifts=await getDocs(query(collection(db,'shifts'),where('uid','==',user.uid),orderBy('startedAt','desc'),limit(30)));
   const sites=await getDocs(collection(db,'sites'));
   const configured = JSON.parse(fs.readFileSync('../config/attendance-sites.json','utf8'));
   assert.equal(sites.size, 3);
   for(const expected of configured) {
    const actual=sites.docs.find(d=>d.id===expected.id)?.data();
    assert.ok(actual, `Missing ${expected.id}`);
    for(const field of ['name','latitude','longitude','radiusMeters','enabled']) assert.equal(actual[field],expected[field]);
   }
   if(a.role==='admin') {
    const users=await getDocs(collection(db,'users')); assert.ok(users.size>=2);
    await getDocs(query(collection(db,'shifts'),where('endedAt','>',new Date())));
    await getDocs(query(collection(db,'shifts'),where('endedAt','==',null)));
    console.log('Administrador: acceso, rol, perfiles, ubicaciones e informes correctos.');
   } else {
    await assert.rejects(getDocs(collection(db,'users')),e=>e.code==='permission-denied');
    await assert.rejects(getDocs(collection(db,'shifts')),e=>e.code==='permission-denied');
    console.log('Chofer: acceso e historial correctos; acceso administrativo rechazado.');
   }
   console.log(`Cuenta ${a.employeeId}: ${shifts.size} jornadas propias; ${sites.size} ubicaciones configuradas.`);
   await signOut(auth);
  } finally { await terminate(db); await deleteApp(app); }
 }
 console.log('Verificación real de Spark completada. No se crearon marcaciones ni puntos ficticios.');
}
main().catch(e=>{console.error(e.code || e.message);process.exitCode=1;});
