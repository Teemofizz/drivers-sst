package com.sst.drivers

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

object AppLanguage {
    fun code(context: Context): String = context.getSharedPreferences("settings", 0).getString("language", "en")?.takeIf { it == "es" } ?: "en"
    fun wrap(context: Context): Context {
        val locale = Locale.forLanguageTag(code(context))
        val configuration = Configuration(context.resources.configuration).apply { setLocale(locale); setLayoutDirection(locale) }
        return context.createConfigurationContext(configuration)
    }
    fun save(context: Context, code: String) {
        require(code in listOf("en", "es"))
        context.getSharedPreferences("settings", 0).edit().putString("language", code).apply()
    }
    fun text(context: Context, id: Int, vararg args: Any): String = wrap(context).getString(id, *args)
}

class UiFailure(val reason: Int, cause: Throwable? = null) : IllegalStateException(null, cause)
internal fun requireUi(condition: Boolean, reason: Int) { if (!condition) throw UiFailure(reason) }
internal fun failUi(reason: Int): Nothing = throw UiFailure(reason)

internal fun localizedSiteName(context: Context, id: String?, fallback: String): String {
    val key = id ?: when (fallback) {
        "Princess Juliana Airport", "Aeropuerto de Saint Maarten", "Aeropuerto Princess Juliana" -> "airport"
        "La Plantation", "The Plantation" -> "plantation"
        "SST Office", "Oficina SST" -> "sst-office"
        else -> ""
    }
    val resource = when (key) {
        "airport" -> R.string.site_airport
        "plantation" -> if (fallback == "Lucky Shopping Center") R.string.site_lucky else R.string.site_plantation
        "sst-office" -> R.string.site_office
        else -> null
    }
    return resource?.let { AppLanguage.text(context, it) } ?: fallback
}
