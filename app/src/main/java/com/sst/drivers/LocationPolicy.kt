package com.sst.drivers

/** Shared decision for the location preview and attendance submission. */
object LocationPolicy {
    val siteIds = setOf("airport", "plantation", "sst-office")
    fun quality(latitude: Double, longitude: Double, accuracy: Double, ageMs: Long, mock: Boolean): String = when {
        !latitude.isFinite() || !longitude.isFinite() || latitude !in -90.0..90.0 || longitude !in -180.0..180.0 -> "invalid"
        mock -> "mock"
        ageMs !in 0..30_000 -> "stale"
        !accuracy.isFinite() || accuracy <= 0 || accuracy > 50 -> "imprecise"
        else -> "precise"
    }
    fun allowed(id: String, enabled: Boolean, radius: Double, distance: Double, accuracy: Double, quality: String): Boolean =
        id in siteIds && enabled && radius.isFinite() && radius in 50.0..500.0 &&
            distance.isFinite() && distance >= 0 && accuracy.isFinite() && accuracy > 0 &&
            quality == "precise" && distance + accuracy <= radius
}
