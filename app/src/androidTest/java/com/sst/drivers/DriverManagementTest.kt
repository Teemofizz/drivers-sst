package com.sst.drivers

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.android.gms.tasks.Tasks
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.Source
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.UUID
import java.util.concurrent.TimeUnit

/** Creates/removes its own fixture only; never modifies an existing driver or attendance. */
@RunWith(AndroidJUnit4::class)
class DriverManagementTest {
    @get:Rule val compose = createEmptyComposeRule()
    private var target: String? = null
    private lateinit var scenario: ActivityScenario<MainActivity>
    @After fun cleanup() = runBlocking {
        target?.let { uid ->
            val profile = FirebaseStore.database.collection("users").document(uid).get(Source.SERVER).let { Tasks.await(it, 30, TimeUnit.SECONDS) }
            if (profile.getTimestamp("deletedAt") == null) runCatching { SparkRepository().call("removeDriver", mapOf("uid" to uid)) }
        }
        if (::scenario.isInitialized) scenario.close()
    }
    private fun ready(text: String) {
        compose.waitUntil(30_000) {
            compose.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty() &&
                compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).fetchSemanticsNodes().isEmpty()
        }
    }
    @Test fun adminCanEditSuspendReactivateAndRemoveDriver() = runBlocking<Unit> {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val arguments = InstrumentationRegistry.getArguments()
        val id = requireNotNull(arguments.getString("sstAdminId"))
        val password = requireNotNull(arguments.getString("sstAdminPassword"))
        Tasks.await(FirebaseAuth.getInstance().signInWithEmailAndPassword("$id@drivers.sst.invalid", password), 30, TimeUnit.SECONDS)
        val employeeId = "sst-native-${System.currentTimeMillis().toString(36)}"
        SparkRepository().call("createDriver", mapOf("employeeId" to employeeId, "name" to "Android UI verification", "password" to UUID.randomUUID().toString()))
        target = Tasks.await(FirebaseStore.database.collection("users").whereEqualTo("employeeId", employeeId).get(Source.SERVER), 30, TimeUnit.SECONDS).documents.single().id
        context.getSharedPreferences("settings", Context.MODE_PRIVATE).edit().putString("language", "en").commit()
        scenario = ActivityScenario.launch(Intent(context, MainActivity::class.java))
        ready("Keep your team on track.")
        compose.onNodeWithText("Manage drivers").performClick()
        ready("Android UI verification")
        compose.onNodeWithText("Search by name or employee ID").performTextInput(employeeId)
        compose.onNodeWithText("Edit driver").performClick()
        compose.onNodeWithText("Full name").performTextReplacement("Android verification updated")
        compose.onNodeWithText("Save changes").performClick()
        ready("Android verification updated")
        compose.onNodeWithText("Edit driver").performClick()
        compose.onNode(isToggleable()).performClick()
        compose.onNodeWithText("Save changes").performClick()
        ready("Access suspended")
        compose.onNodeWithText("Edit driver").performClick()
        compose.onNode(isToggleable()).performClick()
        compose.onNodeWithText("Save changes").performClick()
        ready("Access enabled")
        compose.onNodeWithText("Remove driver").performClick()
        compose.onAllNodesWithText("Remove driver").onLast().performClick()
        ready("No drivers found")
        val removed = Tasks.await(FirebaseStore.database.collection("users").document(target!!).get(Source.SERVER), 30, TimeUnit.SECONDS)
        assertEquals(false, removed.getBoolean("active")); assertNotNull(removed.getTimestamp("deletedAt"))
        assertEquals(FirebaseAuth.getInstance().currentUser!!.uid, removed.getString("deletedBy"))
        compose.onNodeWithText("Search by name or employee ID").performTextClearance()
        compose.waitForIdle()
        val file = File(context.getExternalFilesDir(null), "screenshots/android-manage-drivers.png")
        file.parentFile?.mkdirs()
        file.outputStream().use { compose.onRoot().captureToImage().asAndroidBitmap().compress(Bitmap.CompressFormat.PNG, 100, it) }
    }
}
