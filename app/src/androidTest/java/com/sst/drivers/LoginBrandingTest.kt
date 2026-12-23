package com.sst.drivers

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.firebase.auth.FirebaseAuth
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class LoginBrandingTest {
    @get:Rule val compose = createEmptyComposeRule()
    @Test fun loginShowsOnlyTheHeaderLogoInEnglishAndSpanish() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        FirebaseAuth.getInstance().signOut()
        context.getSharedPreferences("settings", Context.MODE_PRIVATE).edit().putString("language", "en").commit()
        ActivityScenario.launch<MainActivity>(Intent(context, MainActivity::class.java)).use {
            fun check(title: String, fileName: String, description: String) {
                compose.waitUntil(30_000) { compose.onAllNodesWithText(title).fetchSemanticsNodes().isNotEmpty() }
                val root = compose.onRoot().fetchSemanticsNode().boundsInRoot
                val logos = compose.onAllNodesWithContentDescription(description).fetchSemanticsNodes()
                assertEquals(1, logos.count { node -> val bounds=node.boundsInRoot; bounds.width>0 && bounds.height>0 && bounds.overlaps(root) })
                val file = File(context.getExternalFilesDir(null), "screenshots/$fileName.png")
                file.parentFile?.mkdirs()
                file.outputStream().use { stream -> compose.onRoot().captureToImage().asAndroidBitmap().compress(Bitmap.CompressFormat.PNG, 100, stream) }
            }
            check("Welcome to SST", "login-single-logo-en", "St Maarten Sightseeing Tours logo")
            compose.onNodeWithContentDescription("Language").performClick()
            compose.onNodeWithText("Español").performClick()
            check("Bienvenido a SST", "login-single-logo-es", "Logo de St Maarten Sightseeing Tours")
        }
    }
}
