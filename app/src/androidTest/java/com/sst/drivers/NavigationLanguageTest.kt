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
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Source
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.TimeUnit

/** Tests the real app navigation and locale persistence without creating attendance. */
@RunWith(AndroidJUnit4::class)
class NavigationLanguageTest {
    @get:Rule val compose = createEmptyComposeRule()
    private lateinit var scenario: ActivityScenario<MainActivity>
    private lateinit var context: Context
    private var working = false
    private var hasHistory = false
    private val homeEn get() = if (working) "Your shift is open" else "Ready to start?"
    private val homeEs get() = if (working) "Tu jornada está abierta" else "¿Listo para comenzar?"

    @Before fun setup() {
        context = InstrumentationRegistry.getInstrumentation().targetContext
        val arguments = InstrumentationRegistry.getArguments()
        val id = requireNotNull(arguments.getString("sstEmployeeId")) { "Provide the existing pilot ID through instrumentation arguments." }
        val password = requireNotNull(arguments.getString("sstPassword")) { "Provide the existing pilot password through instrumentation arguments." }
        val auth = FirebaseAuth.getInstance()
        Tasks.await(auth.signInWithEmailAndPassword("$id@drivers.sst.invalid", password), 30, TimeUnit.SECONDS)
        val db = FirebaseStore.database
        val profile = Tasks.await(db.collection("users").document(auth.currentUser!!.uid).get(Source.SERVER), 30, TimeUnit.SECONDS)
        working = profile.getString("openShift") != null
        hasHistory = !Tasks.await(db.collection("shifts").whereEqualTo("uid", auth.currentUser!!.uid).limit(1).get(Source.SERVER), 30, TimeUnit.SECONDS).isEmpty
        context.getSharedPreferences("settings", Context.MODE_PRIVATE).edit().putString("language", "en").commit()
        scenario = ActivityScenario.launch(Intent(context, MainActivity::class.java))
        awaitText(homeEn)
    }
    @After fun cleanup() { if (::scenario.isInitialized) scenario.close() }
    private fun awaitText(text: String) {
        compose.waitUntil(30_000) {
            compose.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty() &&
                compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).fetchSemanticsNodes().isEmpty()
        }
    }
    private fun capture(name: String) {
        compose.waitForIdle()
        val file = File(context.getExternalFilesDir(null), "screenshots/$name.png")
        file.parentFile?.mkdirs()
        file.outputStream().use { compose.onRoot().captureToImage().asAndroidBitmap().compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @Test fun historyHasItsOwnScreenAndHomeContainsNoHistoryRows() {
        compose.onNodeWithText("Your check-ins and check-outs").assertDoesNotExist()
        capture("home-en")
        compose.onNodeWithContentDescription("Open menu").performClick()
        compose.onNodeWithText("Work history").performClick()
        awaitText("Your check-ins and check-outs")
        compose.onNodeWithText(homeEn).assertDoesNotExist()
        if (!hasHistory) awaitText("No shifts yet")
        capture("history-en")
        compose.onNodeWithContentDescription("Back").performClick()
        awaitText(homeEn)
        compose.onNodeWithText("Your check-ins and check-outs").assertDoesNotExist()
    }

    @Test fun spanishSwitchPersistsAndCanReturnToEnglish() {
        compose.onNodeWithContentDescription("Language").performClick()
        compose.onNodeWithText("Español").performClick()
        awaitText(homeEs)
        compose.onNodeWithText(homeEn).assertDoesNotExist()
        scenario.recreate()
        awaitText(homeEs)
        capture("home-es")
        compose.onNodeWithContentDescription("Abrir menú").performClick()
        compose.onNodeWithText("Historial de trabajo").performClick()
        awaitText("Tus entradas y salidas")
        compose.onNodeWithText(homeEs).assertDoesNotExist()
        if (!hasHistory) awaitText("Aún no hay jornadas")
        capture("history-es")
        compose.onNodeWithContentDescription("Volver").performClick()
        awaitText(homeEs)
        compose.onNodeWithContentDescription("Idioma").performClick()
        compose.onNodeWithText("English").performClick()
        awaitText(homeEn)
    }

    @Test fun sampleHistoryShowsHoursAndDemoLabelWithoutAddingHoursToHome() {
        compose.onNodeWithContentDescription("Open menu").performClick()
        compose.onNodeWithText("Work history").performClick()
        awaitText("Your check-ins and check-outs")
        compose.waitUntil(30_000) { compose.onAllNodesWithText("DEMO · Sample shift").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("8 h 0 min").assertExists()
        capture("history-demo-en")
        compose.onNodeWithContentDescription("Back").performClick()
        awaitText(homeEn)
        compose.onNodeWithText("8 h 0 min").assertDoesNotExist()
        compose.onNodeWithText("DEMO · Sample shift").assertDoesNotExist()
    }
}
