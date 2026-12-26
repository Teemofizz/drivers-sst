package com.sst.drivers

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableLongStateOf
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import java.util.UUID

@Suppress("UNCHECKED_CAST")
class SstViewModel(application: Application) : AndroidViewModel(application) {
    val ready = FirebaseApp.getApps(application).isNotEmpty()
    private val auth get() = FirebaseAuth.getInstance()
    private val repository by lazy { SparkRepository() }
    private val prefs = application.getSharedPreferences("punch", 0)
    var home by mutableStateOf<Map<String, Any?>?>(null); private set
    var busy by mutableStateOf(false); private set
    var message by mutableStateOf<String?>(null); private set
    var messageIsError by mutableStateOf(false); private set
    var history by mutableStateOf<List<Map<String, Any?>>>(emptyList()); private set
    var next by mutableStateOf<String?>(null); private set
    var report by mutableStateOf<List<Map<String, Any?>>>(emptyList()); private set
    var total by mutableLongStateOf(0L); private set
    var sites by mutableStateOf<List<Map<String, Any?>>>(emptyList()); private set
    var drivers by mutableStateOf<List<Map<String, Any?>>>(emptyList()); private set
    var locationCheck by mutableStateOf<Map<String, Any?>?>(null); private set
    var locating by mutableStateOf(false); private set
    var locationSettingsNeeded by mutableStateOf(false); private set
    var permissionSettingsNeeded by mutableStateOf(false); private set
    init { if (ready && auth.currentUser != null) refresh() }
    private fun text(id: Int, vararg args: Any) = AppLanguage.text(getApplication(), id, *args)
    private suspend fun call(name: String, data: Map<String, Any?> = emptyMap()) = repository.call(name, data)
    private suspend fun readHome() {
        home = call("getHome")
        sites = home?.get("sites") as? List<Map<String, Any?>> ?: emptyList()
    }
    private fun task(block: suspend () -> Unit) {
        if (busy) return
        busy = true; message = null; messageIsError = false; locationSettingsNeeded = false; permissionSettingsNeeded = false
        viewModelScope.launch {
            try { withTimeout(90_000) { block() } }
            catch (e: Exception) {
                if (e is CancellationException && e !is kotlinx.coroutines.TimeoutCancellationException) throw e
                val failure = generateSequence<Throwable>(e) { it.cause }.filterIsInstance<UiFailure>().firstOrNull()
                val reason = failure?.reason ?: when (e) {
                    is UiFailure -> e.reason
                    is FirebaseFirestoreException -> when (e.code) {
                        FirebaseFirestoreException.Code.PERMISSION_DENIED -> R.string.error_permission
                        FirebaseFirestoreException.Code.UNAVAILABLE -> R.string.error_connection
                        FirebaseFirestoreException.Code.RESOURCE_EXHAUSTED -> R.string.error_quota
                        FirebaseFirestoreException.Code.FAILED_PRECONDITION -> R.string.error_index
                        else -> R.string.error_generic
                    }
                    is com.google.firebase.auth.FirebaseAuthUserCollisionException -> R.string.error_duplicate_id
                    is com.google.firebase.auth.FirebaseAuthException -> R.string.error_login
                    is kotlinx.coroutines.TimeoutCancellationException -> R.string.error_connection
                    else -> R.string.error_generic
                }
                locationSettingsNeeded = reason in listOf(R.string.error_gps_off, R.string.error_location_service, R.string.error_gps_timeout)
                permissionSettingsNeeded = reason == R.string.error_precise_permission
                message = text(reason); messageIsError = true
            } finally { busy = false }
        }
    }
    fun login(id: String, password: String) = task {
        val clean = id.trim().lowercase(java.util.Locale.ROOT)
        requireUi(clean.matches(Regex("[a-z0-9-]{3,30}")), R.string.error_employee_id)
        auth.signInWithEmailAndPassword("$clean@drivers.sst.invalid", password).await()
        try {
            readHome()
            prefs.edit().putString("lastEmployeeId", clean).apply()
        } catch (e: Exception) { auth.signOut(); throw e }
    }
    fun savedEmployeeId(): String = prefs.getString("lastEmployeeId", "") ?: ""
    fun refresh() = task {
        try { readHome(); locationCheck = null }
        catch (e: Exception) { auth.signOut(); home = null; throw e }
    }
    fun logout() { auth.signOut(); home = null; history = emptyList(); next = null; report = emptyList(); total = 0; sites = emptyList(); drivers = emptyList(); locationCheck = null; message = null; locationSettingsNeeded = false; permissionSettingsNeeded = false }
    fun clearMessage() { message = null }
    fun loadHistory(more: Boolean = false) = task {
        val response = call("getHistory", if (more) mapOf("before" to next) else emptyMap())
        val rows = response["rows"] as List<Map<String, Any?>>
        history = if (more) (history + rows).distinctBy { it["id"] } else rows
        next = response["next"] as? String
    }
    fun loadReport(day: String) = task {
        report = emptyList(); total = 0
        val response = call("getReport", mapOf("day" to day))
        report = response["rows"] as List<Map<String, Any?>>
        total = (response["totalMinutes"] as Number).toLong()
    }
    fun loadSites() = task { sites = call("getSites")["rows"] as List<Map<String, Any?>> }
    fun saveSite(id: String, lat: String, lon: String, radius: String, enabled: Boolean) = task {
        val data = mapOf("id" to id, "latitude" to (lat.replace(',', '.').toDoubleOrNull() ?: failUi(R.string.error_latitude)), "longitude" to (lon.replace(',', '.').toDoubleOrNull() ?: failUi(R.string.error_longitude)), "radiusMeters" to (radius.replace(',', '.').toDoubleOrNull() ?: failUi(R.string.error_radius)), "enabled" to enabled)
        call("saveSite", data)
        sites = call("getSites")["rows"] as List<Map<String, Any?>>
        locationCheck = null
        message = text(R.string.message_location_saved)
    }
    fun createDriver(id: String, name: String, password: String, done: () -> Unit) = task {
        call("createDriver", mapOf("employeeId" to id.trim().lowercase(java.util.Locale.ROOT), "name" to name.trim(), "password" to password))
        done(); message = text(R.string.message_account_created)
    }
    fun loadDrivers() = task { drivers = call("getDrivers")["rows"] as List<Map<String, Any?>> }
    fun updateDriver(uid: String, name: String, active: Boolean, done: () -> Unit) = task {
        call("updateDriver", mapOf("uid" to uid, "name" to name.trim(), "active" to active))
        drivers = call("getDrivers")["rows"] as List<Map<String, Any?>>
        done(); message = text(R.string.message_driver_updated)
    }
    fun removeDriver(uid: String, done: () -> Unit) = task {
        call("removeDriver", mapOf("uid" to uid))
        drivers = call("getDrivers")["rows"] as List<Map<String, Any?>>
        done(); message = text(R.string.message_driver_removed)
    }
    fun resetDriverPassword(uid: String, password: String, adminPassword: String, requestId: String, done: (Boolean) -> Unit) = task {
        val auditConfirmed = AdminCloud(getApplication()).resetPassword(uid, password, adminPassword, requestId)
        done(auditConfirmed)
        message = text(R.string.message_password_changed)
    }
    fun checkLocation() = task {
        locationCheck = null
        locationCheck = call("checkLocation", mapOf("position" to capturePosition()))
    }
    fun punch() = task {
        locationCheck = null
        val uid = auth.currentUser?.uid ?: failUi(R.string.error_sign_in)
        val key = "$uid-request"
        var request = prefs.getString(key, null)
        if (request == null) {
            val action = if (home?.get("working") == true) "OUT" else "IN"
            request = "$action:${UUID.randomUUID()}"
            requireUi(prefs.edit().putString(key, request).commit(), R.string.error_save_request)
        }
        val parts = request.split(":")
        val response = try {
            val position = capturePosition()
            locationCheck = call("checkLocation", mapOf("position" to position))
            call("punch", mapOf("requestId" to parts[1], "action" to parts[0], "position" to position))
        } catch (e: UiFailure) {
            if (e.reason == R.string.error_state_changed) {
                prefs.edit().remove(key).apply()
                readHome()
            }
            throw e
        }
        prefs.edit().remove(key).apply()
        home = home?.plus("working" to (response["action"] == "IN"))
        val site = localizedSiteName(getApplication(), null, response["site"].toString())
        message = text(if (response["action"] == "IN") R.string.message_check_in else R.string.message_check_out, site)
    }
    private suspend fun capturePosition(): Map<String, Any> {
        locating = true
        val location = try { FreshLocation(getApplication()).capture() } finally { locating = false }
        val age = (SystemClock.elapsedRealtimeNanos() - location.elapsedRealtimeNanos) / 1_000_000
        @Suppress("DEPRECATION") val mock = location.isFromMockProvider
        return mapOf("latitude" to location.latitude, "longitude" to location.longitude, "accuracy" to location.accuracy.toDouble(), "ageMs" to age, "mock" to mock)
    }
}
