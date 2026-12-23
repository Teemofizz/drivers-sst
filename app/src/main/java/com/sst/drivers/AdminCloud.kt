package com.sst.drivers

import android.content.Context
import com.google.firebase.auth.EmailAuthProvider
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URL
import javax.net.ssl.HttpsURLConnection

/** Passwords are changed by the authenticated cloud service, never saved in Firestore or preferences. */
class AdminCloud(private val context: Context) {
    suspend fun resetPassword(uid: String, password: String, adminPassword: String, requestId: String): Boolean {
        requireUi(password.length in 8..128 && adminPassword.isNotEmpty(), R.string.error_password_fields)
        val endpoint = context.getString(R.string.admin_api_url)
        requireUi(endpoint.matches(Regex("https://[a-z0-9.-]+\\.workers\\.dev")), R.string.error_cloud_unavailable)
        val user = FirebaseAuth.getInstance().currentUser ?: failUi(R.string.error_sign_in)
        val email = user.email ?: failUi(R.string.error_admin_only)
        user.reauthenticate(EmailAuthProvider.getCredential(email, adminPassword)).await()
        val token = user.getIdToken(true).await().token ?: failUi(R.string.error_sign_in)
        return withContext(Dispatchers.IO) {
            val connection = URL("$endpoint/api/v1/drivers/${java.net.URLEncoder.encode(uid, "UTF-8")}/password").openConnection() as HttpsURLConnection
            try {
                connection.requestMethod = "POST"; connection.doOutput = true
                connection.connectTimeout = 15_000; connection.readTimeout = 40_000
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setRequestProperty("Authorization", "Bearer $token")
                connection.outputStream.use { it.write(JSONObject(mapOf("password" to password, "requestId" to requestId)).toString().toByteArray(Charsets.UTF_8)) }
                val status = connection.responseCode
                val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                val result = stream?.bufferedReader()?.use { JSONObject(it.readText()) } ?: failUi(R.string.error_password_update)
                if (status !in 200..299 || !result.optBoolean("updated")) {
                    failUi(when (result.optString("error")) {
                        "recent-login-required", "invalid-session", "sign-in-required" -> R.string.error_admin_reauthenticate
                        "admin-only", "driver-only" -> R.string.error_admin_only
                        "invalid-password" -> R.string.error_password_fields
                        else -> R.string.error_password_update
                    })
                }
                result.optBoolean("auditConfirmed")
            } finally { connection.disconnect() }
        }
    }
}
