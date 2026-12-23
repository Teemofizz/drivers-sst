package com.sst.drivers

import android.content.Context
import android.content.Intent
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.android.gms.tasks.Tasks
import com.google.firebase.auth.FirebaseAuth
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class DemoReportTest {
    @get:Rule val compose = createEmptyComposeRule()
    @Test fun adminSeesDemoHoursSeparatelyFromRealTeamTotals() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val arguments = InstrumentationRegistry.getArguments()
        val id = requireNotNull(arguments.getString("sstAdminId"))
        val password = requireNotNull(arguments.getString("sstAdminPassword"))
        Tasks.await(FirebaseAuth.getInstance().signInWithEmailAndPassword("$id@drivers.sst.invalid", password), 30, TimeUnit.SECONDS)
        context.getSharedPreferences("settings", Context.MODE_PRIVATE).edit().putString("language", "en").commit()
        ActivityScenario.launch<MainActivity>(Intent(context, MainActivity::class.java)).use {
            compose.waitUntil(30_000) {
                compose.onAllNodesWithText("Keep your team on track.").fetchSemanticsNodes().isNotEmpty() &&
                    compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).fetchSemanticsNodes().isEmpty()
            }
            compose.onNodeWithText("Hours and shifts").performClick()
            compose.waitUntil(30_000) {
                compose.onAllNodesWithText("Yesterday").fetchSemanticsNodes().firstOrNull()?.config?.contains(SemanticsProperties.Disabled) == false
            }
            compose.onNodeWithText("Yesterday").performClick()
            compose.waitUntil(30_000) { compose.onAllNodesWithText("Demo hours").fetchSemanticsNodes().isNotEmpty() }
            compose.onAllNodesWithText("8 h 0 min")[0].assertExists()
            compose.onNodeWithText("Team total").assertExists()
            compose.onNodeWithText("Sample records for testing only. Excluded from team and driver work totals.").assertExists()
        }
    }
}
