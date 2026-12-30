import { initializeApp } from 'firebase/app';
import { getAuth, setPersistence, browserSessionPersistence, inMemoryPersistence, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, deleteUser, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, doc, collection, query, where, and, or, getDocFromServer, getDocsFromServer, runTransaction, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import config from './firebase-config.json';
import cloud from './cloud-config.json';
import { dayBounds, reportFor, siteIds, validateDriverChange } from './domain.js';
import { monthBounds, monthlyReport } from './monthly.js';

if (config.projectId !== 'drivers-sst') throw new Error('Unexpected Firebase project.');
const app = initializeApp(config, 'sst-local-admin');
export const auth = getAuth(app);
await setPersistence(auth, browserSessionPersistence);
export const db = initializeFirestore(app, { localCache: memoryLocalCache() });
let secondary;
export async function administrator(user = auth.currentUser) {
  if (!user) throw new Error('admin-only');
  const [token, snapshot] = await Promise.all([user.getIdTokenResult(), getDocFromServer(doc(db, 'users', user.uid))]);
  const profile = snapshot.data();
  if (token.claims.admin !== true || profile?.role !== 'admin' || profile?.active !== true) throw new Error('admin-only');
  return { ...profile, uid: user.uid };
}
export async function login(id, password) {
  const employeeId = id.trim().toLowerCase();
  if (!/^[a-z0-9-]{3,30}$/.test(employeeId)) throw new Error('invalid-account');
  return signInWithEmailAndPassword(auth, `${employeeId}@drivers.sst.invalid`, password);
}
export async function getDrivers() {
  const snapshot = await getDocsFromServer(query(collection(db, 'users'), where('role', '==', 'driver')));
  return snapshot.docs.map(d => ({ ...d.data(), uid: d.id })).sort((a, b) => a.name.localeCompare(b.name));
}
const payRef = uid => doc(db, 'users', uid, 'paySettings', 'current');
const readRate = async uid => (await getDocFromServer(payRef(uid))).data() ?? null;

export async function getDriverRate(uid) {
  await administrator();
  return readRate(uid);
}

export async function saveDriverRate(uid, rate) {
  const admin = await administrator();
  await runTransaction(db, async tx => {
    const driver = (await tx.get(doc(db, 'users', uid))).data();
    if (driver?.role !== 'driver' || driver.deletedAt) throw new Error('driver-unavailable');
    const ref = payRef(uid);
    if (rate === null) {
      if ((await tx.get(ref)).exists()) tx.delete(ref);
    } else {
      tx.set(ref, { ...rate, updatedAt: serverTimestamp(), updatedBy: admin.uid });
    }
  });
}

export async function getMonthlyDriverReport(uid, month) {
  const [start] = monthBounds(month);
  await administrator();
  const shifts = collection(db, 'shifts');
  const driverFilter = where('uid', '==', uid);
  const [driver, matching, rate] = await Promise.all([
    getDocFromServer(doc(db, 'users', uid)),
    getDocsFromServer(query(shifts, and(driverFilter, or(where('endedAt', '>', Timestamp.fromMillis(start)), where('endedAt', '==', null))))),
    readRate(uid)
  ]);
  const profile = driver.data();
  if (profile?.role !== 'driver') throw new Error('driver-unavailable');
  const rows = matching.docs.map(item => item.data())
    .map(shift => ({
      demo: shift.demo, startedAt: shift.startedAt.toMillis(), endedAt: shift.endedAt?.toMillis() ?? null
    }));
  return { ...monthlyReport(rows, month, rate), uid, name: profile.name, employeeId: profile.employeeId };
}
export async function updateDriver(uid, changes) {
  await administrator();
  if (uid === auth.currentUser.uid) throw new Error('admin-only');
  return runTransaction(db, async tx => {
    const ref = doc(db, 'users', uid);
    const old = (await tx.get(ref)).data();
    validateDriverChange(old, changes);
    const audit = { updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid };
    tx.update(ref, changes.remove
      ? { active: false, deletedAt: serverTimestamp(), deletedBy: auth.currentUser.uid, ...audit }
      : { name: changes.name.trim(), active: changes.active, ...audit });
  });
}
export async function resetDriverPassword(uid, password, administratorPassword, requestId) {
  await administrator();
  if (!cloud.adminApiUrl || !/^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(cloud.adminApiUrl)) throw new Error('cloud-not-configured');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new Error('invalid-password');
  const user = auth.currentUser;
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, administratorPassword));
  const token = await user.getIdToken(true);
  const response = await fetch(`${cloud.adminApiUrl}/api/v1/drivers/${encodeURIComponent(uid)}/password`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, requestId }), signal: AbortSignal.timeout(40000)
  });
  const result = await response.json();
  if (!response.ok || result.updated !== true) throw new Error(result.error || 'password-update-failed');
  return result;
}
export async function createDriver(employeeId, name, password) {
  await administrator();
  const id = employeeId.trim().toLowerCase(), cleanName = name.trim();
  if (!/^[a-z0-9-]{3,30}$/.test(id) || cleanName.length < 2 || cleanName.length > 100 || password.length < 8 || password.length > 128) throw new Error('invalid-account');
  if (!secondary) {
    secondary = getAuth(initializeApp(config, 'sst-local-provisioning'));
    await setPersistence(secondary, inMemoryPersistence);
  }
  try {
    const { user } = await createUserWithEmailAndPassword(secondary, `${id}@drivers.sst.invalid`, password);
    try {
      await runTransaction(db, async tx => {
        const reservation = doc(db, 'employeeIds', id);
        if ((await tx.get(reservation)).exists()) throw new Error('duplicate-id');
        tx.set(reservation, { uid: user.uid });
        tx.set(doc(db, 'users', user.uid), { employeeId: id, name: cleanName, role: 'driver', active: true, openShift: null });
      });
    } catch (error) {
      let stored;
      try { stored = await getDocFromServer(doc(db, 'users', user.uid)); } catch { throw new Error('profile-unconfirmed'); }
      if (stored.data()?.employeeId !== id) {
        if (!stored.exists()) { try { await deleteUser(user); } catch { /* operator must inspect unconfirmed identity */ } }
        throw new Error('profile-unconfirmed');
      }
    }
  } finally { await signOut(secondary); }
}
export async function serverNow() {
  const ref = doc(db, 'users', auth.currentUser.uid, 'clock', 'now');
  await setDoc(ref, { at: serverTimestamp() });
  return (await getDocFromServer(ref)).data().at.toMillis();
}
export async function getReport(day) {
  const [start] = dayBounds(day);
  const [closed, open, now] = await Promise.all([
    getDocsFromServer(query(collection(db, 'shifts'), where('endedAt', '>', Timestamp.fromMillis(start)))),
    getDocsFromServer(query(collection(db, 'shifts'), where('endedAt', '==', null))), serverNow()
  ]);
  const docs = [...new Map([...closed.docs, ...open.docs].map(d => [d.id, d])).values()];
  const rows = docs.map(d => ({ ...d.data(), id: d.id, startedAt: d.data().startedAt.toMillis(), endedAt: d.data().endedAt?.toMillis() ?? null }));
  return reportFor(rows, day, now);
}
export async function getSites() {
  const snapshot = await getDocsFromServer(collection(db, 'sites'));
  return snapshot.docs.filter(d => siteIds.includes(d.id)).map(d => ({ ...d.data(), id: d.id }));
}
export async function saveSite(id, values) {
  await administrator();
  if (!siteIds.includes(id) || !Number.isFinite(values.latitude) || !Number.isFinite(values.longitude) || Math.abs(values.latitude) > 90 || Math.abs(values.longitude) > 180 || !Number.isFinite(values.radiusMeters) || values.radiusMeters < 50 || values.radiusMeters > 500) throw new Error('invalid-site');
  const names = { 'sst-office': 'SST Office', airport: 'Princess Juliana Airport', plantation: 'Lucky Shopping Center' };
  await setDoc(doc(db, 'sites', id), { ...values, name: names[id] });
}
