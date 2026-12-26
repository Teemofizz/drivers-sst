package com.sst.drivers

import android.location.Location
import com.google.firebase.FirebaseApp
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.Source
import kotlinx.coroutines.tasks.await
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** Spark-only backend: every write is checked by the deployed Firestore rules. */
@Suppress("UNCHECKED_CAST")
class SparkRepository {
    private val auth get() = FirebaseAuth.getInstance()
    private val db get() = FirebaseStore.database
    private val zone = ZoneId.of("America/Lower_Princes")
    private val uid get() = auth.currentUser?.uid ?: failUi(R.string.error_sign_in)
    private val user get() = db.collection("users").document(uid)
    private suspend fun profile(): DocumentSnapshot {
        val p = user.get(Source.SERVER).await()
        requireUi(p.exists() && p.getBoolean("active") == true, R.string.error_inactive)
        return p
    }
    private suspend fun requireAdmin() {
        val p = profile()
        requireUi(p.getString("role") == "admin" && auth.currentUser!!.getIdToken(false).await().claims["admin"] == true, R.string.error_admin_only)
    }
    private suspend fun serverNow(): Long {
        val clock = user.collection("clock").document("now")
        clock.set(mapOf("at" to FieldValue.serverTimestamp())).await()
        return clock.get(Source.SERVER).await().getTimestamp("at")!!.toDate().time
    }
    suspend fun call(name: String, data: Map<String, Any?>): Map<String, Any?> = when (name) {
        "getHome" -> {
            val p = profile()
            val claims = auth.currentUser!!.getIdToken(false).await().claims
            mapOf("uid" to uid, "name" to p.getString("name"), "employeeId" to p.getString("employeeId"), "admin" to (claims["admin"] == true && p.getString("role") == "admin"), "working" to (p.getString("openShift") != null), "sites" to db.collection("sites").get(Source.SERVER).await().documents.map { it.data!! + ("id" to it.id) })
        }
        "getHistory" -> history(data)
        "getReport" -> report(data)
        "getSites" -> { profile(); mapOf("rows" to db.collection("sites").get(Source.SERVER).await().documents.map { it.data!! + ("id" to it.id) }) }
        "saveSite" -> { saveSite(data); mapOf("ok" to true) }
        "createDriver" -> { createDriver(data); mapOf("ok" to true) }
        "getDrivers" -> { mapOf("rows" to drivers()) }
        "updateDriver" -> { manageDriver(data, false); mapOf("ok" to true) }
        "removeDriver" -> { manageDriver(data, true); mapOf("ok" to true) }
        "checkLocation" -> { profile(); preview(data["position"] as Map<String, Any?>) }
        "punch" -> punch(data)
        else -> failUi(R.string.error_generic)
    }
    private fun row(d: DocumentSnapshot): Map<String, Any?> = mapOf(
        "id" to d.id, "name" to d.getString("name"), "employeeId" to d.getString("employeeId"), "demo" to (d.getBoolean("demo") == true),
        "startedAt" to d.getTimestamp("startedAt")!!.toDate().time, "endedAt" to d.getTimestamp("endedAt")?.toDate()?.time,
        "entrySite" to d.getString("entrySite"), "exitSite" to d.getString("exitSite"), "entrySiteId" to d.getString("entrySiteId"), "exitSiteId" to d.getString("exitSiteId")
    )
    private suspend fun history(data: Map<String, Any?>): Map<String, Any?> {
        profile()
        val today = Instant.ofEpochMilli(serverNow()).atZone(zone).toLocalDate()
        var query = db.collection("shifts").whereEqualTo("uid", uid).orderBy("startedAt", Query.Direction.DESCENDING)
        (data["before"] as? String)?.let { id ->
            val cursor = db.collection("shifts").document(id).get(Source.SERVER).await()
            requireUi(cursor.getString("uid") == uid, R.string.error_history)
            query = query.startAfter(cursor)
        }
        val docs = query.limit(31).get(Source.SERVER).await().documents
        val rows = docs.take(30).map { d ->
            val r = row(d)
            val end = r["endedAt"] as? Long
            if (end != null && Instant.ofEpochMilli(end).atZone(zone).toLocalDate().isBefore(today)) {
                r + ("minutes" to ((end - (r["startedAt"] as Long)) / 60000))
            } else r
        }
        return mapOf("rows" to rows, "next" to if (docs.size > 30) docs[29].id else null)
    }
    private suspend fun report(data: Map<String, Any?>): Map<String, Any?> {
        requireAdmin()
        val day = try { LocalDate.parse(data["day"] as String) } catch (_: Exception) { failUi(R.string.error_date) }
        val start = day.atStartOfDay(zone).toInstant().toEpochMilli()
        val end = day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli()
        val now = serverNow()
        // A small fleet: read closed shifts overlapping the date plus open shifts only.
        val closed = db.collection("shifts").whereGreaterThan("endedAt", Timestamp(java.util.Date(start))).get(Source.SERVER).await()
        val open = db.collection("shifts").whereEqualTo("endedAt", null).get(Source.SERVER).await()
        val rows = (closed.documents + open.documents).distinctBy { it.id }.map { row(it) }.filter { (it["startedAt"] as Long) < end && ((it["endedAt"] as? Long) ?: now) > start }.map { r ->
            r + ("minutes" to WorkTime.overlapMinutes(r["startedAt"] as Long, r["endedAt"] as? Long, start, end, now))
        }.sortedByDescending { it["startedAt"] as Long }
        return mapOf("rows" to rows, "totalMinutes" to WorkTime.realTotal(rows))
    }
    private suspend fun saveSite(data: Map<String, Any?>) {
        requireAdmin()
        val names = mapOf("airport" to "Princess Juliana Airport", "plantation" to "Lucky Shopping Center", "sst-office" to "SST Office")
        val id = data["id"] as String
        val lat = (data["latitude"] as Number).toDouble(); val lon = (data["longitude"] as Number).toDouble(); val radius = (data["radiusMeters"] as Number).toDouble()
        requireUi(names.containsKey(id) && lat.isFinite() && lon.isFinite() && lat in -90.0..90.0 && lon in -180.0..180.0 && radius in 50.0..500.0, R.string.error_coordinates)
        db.collection("sites").document(id).set(mapOf("name" to names[id], "latitude" to lat, "longitude" to lon, "radiusMeters" to radius, "enabled" to data["enabled"])).await()
    }
    private suspend fun createDriver(data: Map<String, Any?>) {
        requireAdmin()
        val id = data["employeeId"] as String; val name = (data["name"] as String).trim(); val password = data["password"] as String
        requireUi(id.matches(Regex("[a-z0-9-]{3,30}")) && name.length in 2..100 && password.length in 8..128, R.string.error_account_fields)
        val secondary = FirebaseApp.getApps(FirebaseApp.getInstance().applicationContext).find { it.name == "driver-provisioning" }
            ?: FirebaseApp.initializeApp(FirebaseApp.getInstance().applicationContext, FirebaseApp.getInstance().options, "driver-provisioning")
        val secondaryAuth = FirebaseAuth.getInstance(secondary)
        try {
            val newUser = secondaryAuth.createUserWithEmailAndPassword("$id@drivers.sst.invalid", password).await().user!!
            try {
                db.runTransaction { tx ->
                    val idRef = db.collection("employeeIds").document(id)
                    requireUi(!tx.get(idRef).exists(), R.string.error_duplicate_id)
                    tx.set(idRef, mapOf("uid" to newUser.uid))
                    tx.set(db.collection("users").document(newUser.uid), mapOf("employeeId" to id, "name" to name, "role" to "driver", "active" to true, "openShift" to null))
                }.await()
            } catch (e: Exception) {
                // Preserve a committed profile when only the acknowledgement was lost.
                val stored = runCatching { db.collection("users").document(newUser.uid).get(Source.SERVER).await() }.getOrNull()
                if (stored?.getString("employeeId") != id) {
                    if (stored != null && !stored.exists()) runCatching { newUser.delete().await() }
                    throw UiFailure(R.string.error_profile_unconfirmed, e)
                }
            }
        } finally { secondaryAuth.signOut() }
    }
    private suspend fun drivers(): List<Map<String, Any?>> {
        requireAdmin()
        return db.collection("users").whereEqualTo("role", "driver").get(Source.SERVER).await().documents
            .filter { it.getTimestamp("deletedAt") == null }
            .map { mapOf("uid" to it.id, "employeeId" to it.getString("employeeId"), "name" to it.getString("name"), "active" to it.getBoolean("active"), "working" to (it.getString("openShift") != null)) }
            .sortedBy { it["name"].toString().lowercase(java.util.Locale.ROOT) }
    }
    private suspend fun manageDriver(data: Map<String, Any?>, remove: Boolean) {
        requireAdmin()
        val target = data["uid"] as? String ?: failUi(R.string.error_driver_not_found)
        requireUi(target != uid, R.string.error_admin_only)
        val name = (data["name"] as? String)?.trim()
        val active = data["active"] as? Boolean
        if (!remove) requireUi(name != null && name.length in 2..100 && active != null, R.string.error_driver_fields)
        db.runTransaction { tx ->
            val ref = db.collection("users").document(target)
            val old = tx.get(ref)
            requireUi(old.exists() && old.getString("role") == "driver" && old.getTimestamp("deletedAt") == null, R.string.error_driver_not_found)
            requireUi(!(remove || active == false) || old.getString("openShift") == null, R.string.error_driver_open_shift)
            val changes: Map<String, Any?> = if (remove) mapOf("active" to false, "deletedAt" to FieldValue.serverTimestamp(), "deletedBy" to uid, "updatedAt" to FieldValue.serverTimestamp(), "updatedBy" to uid)
                else mapOf("name" to name, "active" to active, "updatedAt" to FieldValue.serverTimestamp(), "updatedBy" to uid)
            tx.update(ref, changes)
        }.await()
    }
    private suspend fun locate(geo: Map<String, Any?>): Pair<DocumentSnapshot, Double> {
        val lat = (geo["latitude"] as Number).toDouble(); val lon = (geo["longitude"] as Number).toDouble()
        requireUi(lat.isFinite() && lon.isFinite() && lat in -90.0..90.0 && lon in -180.0..180.0, R.string.error_coordinates)
        val candidates = db.collection("sites").get(Source.SERVER).await().documents
            .filter { it.id in LocationPolicy.siteIds && it.getBoolean("enabled") == true }
            .map { site ->
                val result = FloatArray(1)
                Location.distanceBetween(lat, lon, site.getDouble("latitude")!!, site.getDouble("longitude")!!, result)
                site to result[0].toDouble()
            }.sortedBy { it.second }
        requireUi(candidates.isNotEmpty(), R.string.error_no_sites)
        return candidates.firstOrNull { (site, distance) -> allowed(site, distance, geo) } ?: candidates.first()
    }
    private fun quality(geo: Map<String, Any?>) = LocationPolicy.quality(
        (geo["latitude"] as Number).toDouble(), (geo["longitude"] as Number).toDouble(),
        (geo["accuracy"] as Number).toDouble(), (geo["ageMs"] as Number).toLong(), geo["mock"] != false
    )
    private fun allowed(site: DocumentSnapshot, distance: Double, geo: Map<String, Any?>) = LocationPolicy.allowed(
        site.id, site.getBoolean("enabled") == true, site.getDouble("radiusMeters")!!, distance,
        (geo["accuracy"] as Number).toDouble(), quality(geo)
    )
    private suspend fun preview(geo: Map<String, Any?>): Map<String, Any?> {
        val (site, distance) = locate(geo)
        return mapOf("id" to site.id, "name" to site.getString("name"), "distance" to distance,
            "accuracy" to geo["accuracy"], "radius" to site.getDouble("radiusMeters"),
            "quality" to quality(geo), "checkedAt" to System.currentTimeMillis(), "allowed" to allowed(site, distance, geo))
    }
    private suspend fun punch(data: Map<String, Any?>): Map<String, Any?> {
        val p = profile()
        requireUi(p.getString("role") == "driver", R.string.error_driver_only)
        val rid = data["requestId"] as String; val action = data["action"] as String
        val receipt = user.collection("receipts").document(rid)
        val previous = receipt.get(Source.SERVER).await()
        if (previous.exists()) return previous.data!!
        val geo = data["position"] as Map<String, Any?>
        when (quality(geo)) {
            "mock" -> failUi(R.string.error_mock_location)
            "stale" -> failUi(R.string.error_stale_location)
            "precise" -> Unit
            else -> failUi(R.string.error_accuracy)
        }
        val (site, distance) = locate(geo)
        requireUi(allowed(site, distance, geo), R.string.error_outside)
        val now = serverNow()
        val newShift = db.collection("shifts").document()
        try {
            db.runTransaction { tx ->
                if (!tx.get(receipt).exists()) {
                    val current = tx.get(user)
                    requireUi(current.getBoolean("active") == true, R.string.error_inactive)
                    requireUi(current.getTimestamp("lastPunchAt")?.toDate()?.time?.let { now - it >= 30_000 } != false, R.string.error_cooldown)
                    val open = current.getString("openShift")
                    requireUi((action == "IN") != (open != null), R.string.error_state_changed)
                    val shift = if (action == "IN") newShift else db.collection("shifts").document(open!!)
                    if (action == "OUT") {
                        val old = tx.get(shift)
                        requireUi(old.getString("uid") == uid && old.getTimestamp("endedAt") == null, R.string.error_shift)
                    }
                    val time = FieldValue.serverTimestamp()
                    if (action == "IN") tx.set(shift, mapOf("uid" to uid, "employeeId" to current.getString("employeeId"), "name" to current.getString("name"), "startedAt" to time, "endedAt" to null, "entrySite" to site.getString("name"), "entrySiteId" to site.id, "entryPosition" to geo, "entryRequestId" to rid))
                    else tx.update(shift, mapOf("endedAt" to time, "exitSite" to site.getString("name"), "exitSiteId" to site.id, "exitPosition" to geo, "exitRequestId" to rid))
                    tx.update(user, mapOf("openShift" to if (action == "IN") shift.id else null, "lastPunchAt" to time, "lastRequestId" to rid))
                    tx.set(receipt, mapOf("action" to action, "at" to time, "shiftId" to shift.id, "site" to site.getString("name")))
                }
            }.await()
        } catch (e: com.google.firebase.firestore.FirebaseFirestoreException) {
            if (e.code == com.google.firebase.firestore.FirebaseFirestoreException.Code.PERMISSION_DENIED) failUi(R.string.error_mark_denied)
            throw e
        }
        return receipt.get(Source.SERVER).await().data ?: failUi(R.string.error_receipt)
    }
}
