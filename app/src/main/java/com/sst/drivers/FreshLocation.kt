package com.sst.drivers

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Looper
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** A bounded foreground capture; every completion/cancellation removes the subscription. */
class FreshLocation(private val context: Context) {
    @SuppressLint("MissingPermission")
    suspend fun capture(): Location {
        requireUi(ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED, R.string.error_precise_permission)
        requireUi(LocationManagerCompat.isLocationEnabled(context.getSystemService(LocationManager::class.java)), R.string.error_gps_off)
        val client = LocationServices.getFusedLocationProviderClient(context)
        var best: Location? = null
        return withTimeoutOrNull(45_000) {
            suspendCancellableCoroutine { continuation ->
                val callback = object : LocationCallback() {
                    override fun onLocationResult(result: LocationResult) {
                        for (location in result.locations) {
                            if (!continuation.isActive) return
                            val age = (SystemClock.elapsedRealtimeNanos() - location.elapsedRealtimeNanos) / 1_000_000
                            if (age !in 0..30_000 || !location.hasAccuracy() || location.accuracy <= 0) continue
                            val bestAge = best?.let { (SystemClock.elapsedRealtimeNanos() - it.elapsedRealtimeNanos) / 1_000_000 }
                            if (best == null || bestAge!! > 30_000 || location.accuracy < best!!.accuracy) best = location
                            @Suppress("DEPRECATION") val mock = location.isFromMockProvider
                            if (mock || location.accuracy <= 50) {
                                client.removeLocationUpdates(this)
                                continuation.resume(location)
                                return
                            }
                        }
                    }
                }
                continuation.invokeOnCancellation { client.removeLocationUpdates(callback) }
                val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 1_000)
                    .setMinUpdateIntervalMillis(500)
                    .setMaxUpdateAgeMillis(0)
                    .setWaitForAccurateLocation(true)
                    .setDurationMillis(45_000)
                    .build()
                client.requestLocationUpdates(request, callback, Looper.getMainLooper())
                    .addOnSuccessListener { if (!continuation.isActive) client.removeLocationUpdates(callback) }
                    .addOnFailureListener { error ->
                        client.removeLocationUpdates(callback)
                        if (continuation.isActive) continuation.resumeWithException(UiFailure(R.string.error_location_service, error))
                    }
            }
        } ?: best?.takeIf { (SystemClock.elapsedRealtimeNanos() - it.elapsedRealtimeNanos) / 1_000_000 in 0..30_000 }
            ?: failUi(R.string.error_gps_timeout)
    }
}
