package com.sst.drivers

import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import kotlinx.coroutines.runBlocking
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.Locale

/** Explicit opt-in: real foreground GPS, no test provider, no attendance or account changes. */
@RunWith(AndroidJUnit4::class)
class PhysicalLocationDiagnosticTest {
    @Test fun inspectRealLocationWithoutRecordingAttendance() = runBlocking {
        assumeTrue(InstrumentationRegistry.getArguments().getString("sstLocationDiagnostic") == "true")
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        ActivityScenario.launch<MainActivity>(Intent(context, MainActivity::class.java)).use {
            val location = FreshLocation(context).capture()
            val age = (SystemClock.elapsedRealtimeNanos() - location.elapsedRealtimeNanos) / 1_000_000
            @Suppress("DEPRECATION") val mock = location.isFromMockProvider
            val geo = mapOf("latitude" to location.latitude, "longitude" to location.longitude,
                "accuracy" to location.accuracy.toDouble(), "ageMs" to age, "mock" to mock)
            instrumentation.sendStatus(0, Bundle().apply {
                putString("stream", "\nLOCATION quality=${LocationPolicy.quality(location.latitude, location.longitude, location.accuracy.toDouble(), age, mock)} accuracyM=${location.accuracy} ageMs=$age mock=$mock\n")
            })
            val preview = SparkRepository().call("checkLocation", mapOf("position" to geo))
            instrumentation.sendStatus(0, Bundle().apply {
                putString("stream", String.format(Locale.ROOT, "SITE id=%s distanceM=%.1f radiusM=%s allowed=%s\n",
                    preview["id"], (preview["distance"] as Number).toDouble(), preview["radius"], preview["allowed"]))
            })
        }
    }
}
