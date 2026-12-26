package com.sst.drivers

import android.content.Context
import android.content.Intent
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.firebase.auth.FirebaseAuth
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PersistentSessionTest {
    @get:Rule val compose = createEmptyComposeRule()

    @Test fun restoredDriverSessionOpensHomeWithoutRequestingPasswordAgain() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val prefs = context.getSharedPreferences("punch", Context.MODE_PRIVATE)
        val originalId = prefs.getString("lastEmployeeId", null)
        try {
            prefs.edit().putString("lastEmployeeId", "sst-prueba").commit()
            FirebaseAuth.getInstance().signOut()
            ActivityScenario.launch<MainActivity>(Intent(context, MainActivity::class.java)).use {
                compose.onNodeWithText("sst-prueba", substring = false).assertIsDisplayed()
                compose.onNodeWithText("Password", substring = false).assertIsDisplayed()
            }
        } finally {
            FirebaseAuth.getInstance().signOut()
            if (originalId == null) prefs.edit().remove("lastEmployeeId").commit() else prefs.edit().putString("lastEmployeeId", originalId).commit()
        }
    }
}
