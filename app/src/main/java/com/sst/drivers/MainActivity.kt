package com.sst.drivers

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ClipDescription
import android.net.Uri
import android.os.Bundle
import android.os.Build
import android.os.PersistableBundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.UUID
import kotlin.math.roundToInt

private val Navy = Color(0xFF112D3C)
private val Teal = Color(0xFF007A68)
private val Mint = Color(0xFFDFF4EC)
private val Canvas = Color(0xFFF3F6F7)
private val Muted = Color(0xFF62747D)
private val Line = Color(0xFFE0E7EA)
private val Island = ZoneId.of("America/Lower_Princes")
private enum class Screen { Home, History, Report, Drivers, DriverList, Sites }
private data class PasswordReceipt(val password: String, val auditConfirmed: Boolean)
private data class LocationChoice(val id: String, @StringRes val label: Int, val mark: Mark, val url: String)
private val Locations = listOf(
    LocationChoice("sst-office", R.string.site_office, Mark.Office, "https://maps.app.goo.gl/FL2ZbTz9p6CH92uY6"),
    LocationChoice("airport", R.string.site_airport, Mark.Plane, "https://maps.app.goo.gl/YMUu8DVShgQbPx2t7"),
    LocationChoice("plantation", R.string.site_plantation, Mark.Hotel, "https://maps.app.goo.gl/nvVx3PyghBegS6Mp6")
)

class MainActivity : ComponentActivity() {
    override fun attachBaseContext(newBase: Context) { super.attachBaseContext(AppLanguage.wrap(newBase)) }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = lightColorScheme(primary = Teal, secondary = Navy, background = Canvas, surface = Color.White, onBackground = Navy, onSurface = Navy), typography = Typography()) {
                SstApp()
            }
        }
    }
}

@Composable private fun SstApp(vm: SstViewModel = viewModel()) {
    var screen by rememberSaveable { mutableStateOf(Screen.Home) }
    val home = vm.home
    var lastUid by rememberSaveable { mutableStateOf(home?.get("uid") as? String) }
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val admin = home?.get("admin") == true
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner, home?.get("uid"), screen) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && vm.home != null && screen == Screen.Home && !vm.busy) vm.refresh()
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    LaunchedEffect(home?.get("uid")) {
        val uid = home?.get("uid") as? String
        if (uid != lastUid) { screen = Screen.Home; lastUid = uid }
    }
    fun navigate(next: Screen) { vm.clearMessage(); screen = next; scope.launch { drawer.close() } }
    BackHandler(screen != Screen.Home || drawer.isOpen) {
        if (drawer.isOpen) scope.launch { drawer.close() } else navigate(Screen.Home)
    }
    LaunchedEffect(screen) { if (screen == Screen.History && home != null) vm.loadHistory() }
    val pageTitle = when (screen) {
        Screen.Home -> if (admin) R.string.admin_portal else R.string.driver_portal
        Screen.History -> R.string.history
        Screen.Report -> R.string.report_title
        Screen.Drivers -> R.string.create_driver
        Screen.DriverList -> R.string.manage_drivers
        Screen.Sites -> R.string.manage_locations
    }
    ModalNavigationDrawer(
        drawerState = drawer,
        gesturesEnabled = home != null && screen == Screen.Home,
        drawerContent = {
            ModalDrawerSheet(Modifier.width(300.dp), drawerContainerColor = Color.White) {
                Column(Modifier.fillMaxHeight().padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Spacer(Modifier.height(20.dp)); Brand()
                    Spacer(Modifier.height(14.dp))
                    Text(stringResource(R.string.account_label), fontSize = 11.sp, letterSpacing = 1.5.sp, color = Muted)
                    Text(home?.get("name")?.toString() ?: "", fontSize = 21.sp, fontWeight = FontWeight.Bold)
                    Text(home?.get("employeeId")?.toString() ?: "", color = Muted)
                    HorizontalDivider(Modifier.padding(vertical = 14.dp), color = Line)
                    NavigationDrawerItem(label = { Text(stringResource(R.string.home)) }, selected = screen == Screen.Home, icon = { Glyph(Mark.Office, Teal) }, onClick = { navigate(Screen.Home) })
                    if (!admin) NavigationDrawerItem(label = { Text(stringResource(R.string.history)) }, selected = screen == Screen.History, icon = { Glyph(Mark.History, Teal) }, onClick = { if (!vm.busy) navigate(Screen.History) })
                    Spacer(Modifier.weight(1f))
                    TextButton(enabled = !vm.busy, onClick = { scope.launch { drawer.close() }; vm.logout() }) {
                        Glyph(Mark.Exit, Muted); Spacer(Modifier.width(12.dp)); Text(stringResource(R.string.sign_out), color = Muted)
                    }
                    Spacer(Modifier.height(20.dp))
                }
            }
        }
    ) {
        Scaffold(
            containerColor = Canvas,
            topBar = {
                Column(Modifier.background(Color.White).statusBarsPadding()) {
                    Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (home != null) {
                            val description = stringResource(if (screen == Screen.Home) R.string.menu else R.string.back)
                            IconButton(onClick = { if (screen == Screen.Home) scope.launch { drawer.open() } else navigate(Screen.Home) }, modifier = Modifier.size(44.dp).background(Canvas, RoundedCornerShape(14.dp)).semantics { contentDescription = description }) {
                                Glyph(if (screen == Screen.Home) Mark.Menu else Mark.Back, Navy)
                            }
                            Spacer(Modifier.width(12.dp))
                        }
                        Image(painterResource(R.drawable.sst_symbol), stringResource(R.string.company_logo), Modifier.size(42.dp).clip(RoundedCornerShape(9.dp)))
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text("SST Drivers", fontWeight = FontWeight.ExtraBold, fontSize = 20.sp, letterSpacing = (-0.6).sp)
                            Text(if (home == null) stringResource(R.string.brand_subtitle) else stringResource(pageTitle), color = Muted, fontSize = 11.sp, letterSpacing = 0.6.sp)
                        }
                        LanguageMenu(vm)
                    }
                    if (vm.busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Teal, trackColor = Mint)
                    else HorizontalDivider(color = Line)
                }
            }
        ) { padding ->
            Column(Modifier.fillMaxSize().padding(padding).imePadding()) {
                MessageBanner(vm)
                if (vm.locating) Text(stringResource(R.string.locating_help), Modifier.padding(horizontal = 22.dp, vertical = 10.dp), color = Muted, fontSize = 14.sp)
                Box(Modifier.weight(1f)) {
                    when {
                        !vm.ready -> SetupScreen()
                        home == null -> Login(vm)
                        screen == Screen.History && !admin -> HistoryScreen(vm)
                        screen == Screen.Report && admin -> ReportScreen(vm)
                        screen == Screen.Drivers && admin -> DriverForm(vm)
                        screen == Screen.DriverList && admin -> DriverDirectory(vm)
                        screen == Screen.Sites && admin -> SiteForm(vm)
                        admin -> AdminHome(vm) { navigate(it) }
                        else -> DriverHome(vm)
                    }
                }
            }
        }
    }
}

@Composable private fun Brand() {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Image(painterResource(R.drawable.sst_symbol), stringResource(R.string.company_logo), Modifier.size(64.dp).clip(RoundedCornerShape(12.dp)))
        Column { Text("SST Drivers", fontSize = 21.sp, fontWeight = FontWeight.ExtraBold); Text(stringResource(R.string.brand_subtitle), color = Muted, fontSize = 10.sp, letterSpacing = 1.5.sp) }
    }
}

@Composable private fun LanguageMenu(vm: SstViewModel) {
    val context = LocalContext.current
    var expanded by remember { mutableStateOf(false) }
    val description = stringResource(R.string.language)
    Box {
        OutlinedButton(onClick = { expanded = true }, enabled = !vm.busy, shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, Line), contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp), modifier = Modifier.heightIn(min = 44.dp).semantics { contentDescription = description }) {
            Text(AppLanguage.code(context).uppercase(Locale.ROOT), color = Navy, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Spacer(Modifier.width(4.dp)); Glyph(Mark.Chevron, Muted, 16.dp)
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            listOf("en" to "English", "es" to "Español").forEach { (code, label) ->
                DropdownMenuItem(text = { Text(label) }, trailingIcon = { if (AppLanguage.code(context) == code) Glyph(Mark.Check, Teal, 18.dp) }, onClick = {
                    expanded = false
                    if (AppLanguage.code(context) != code) {
                        AppLanguage.save(context, code); vm.clearMessage()
                        generateSequence(context) { (it as? ContextWrapper)?.baseContext }.filterIsInstance<Activity>().firstOrNull()?.recreate()
                    }
                })
            }
        }
    }
}

@Composable private fun MessageBanner(vm: SstViewModel) {
    val context = LocalContext.current
    vm.message?.let { message ->
        val color = if (vm.messageIsError) Color(0xFF8E3028) else Teal
        val background = if (vm.messageIsError) Color(0xFFFFECE8) else Mint
        Surface(color = background, shape = RoundedCornerShape(18.dp), modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 16.dp).fillMaxWidth()) {
            Row(Modifier.padding(start = 16.dp, top = 8.dp, bottom = 8.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Glyph(if (vm.messageIsError) Mark.Pin else Mark.Check, color, 22.dp)
                Text(message, Modifier.weight(1f).padding(horizontal = 12.dp), color = color, fontSize = 16.sp)
                val description = stringResource(R.string.dismiss)
                IconButton(onClick = vm::clearMessage, modifier = Modifier.semantics { contentDescription = description }) { Glyph(Mark.Close, color, 18.dp) }
            }
        }
        if (vm.permissionSettingsNeeded || vm.locationSettingsNeeded) TextButton(
            onClick = {
                val intent = if (vm.permissionSettingsNeeded) Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
                    else Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
                context.startActivity(intent)
            }, modifier = Modifier.padding(horizontal = 20.dp)
        ) { Text(stringResource(if (vm.permissionSettingsNeeded) R.string.open_app_settings else R.string.open_location_settings)) }
    }
}

@Composable private fun PageColumn(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(22.dp), verticalArrangement = Arrangement.spacedBy(22.dp), content = content)
}

@Composable private fun Login(vm: SstViewModel) {
    var id by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    PageColumn {
        Spacer(Modifier.height(12.dp))
        Surface(color = Navy, shape = RoundedCornerShape(28.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(26.dp), verticalArrangement = Arrangement.spacedBy(18.dp)) {
                Image(painterResource(R.drawable.sst_symbol), stringResource(R.string.company_logo), Modifier.size(140.dp).clip(RoundedCornerShape(18.dp)).align(Alignment.CenterHorizontally))
                Text(stringResource(R.string.welcome), fontSize = 31.sp, lineHeight = 36.sp, fontWeight = FontWeight.Bold, color = Color.White)
                Text(stringResource(R.string.login_intro), fontSize = 18.sp, lineHeight = 26.sp, color = Color(0xFFBFD3D8))
            }
        }
        WhiteCard {
            Text(stringResource(R.string.login_help), color = Muted, fontSize = 16.sp, lineHeight = 24.sp)
            Field(R.string.employee_id, id) { id = it }
            Field(R.string.password, password, secret = true) { password = it }
            ActionButton(stringResource(R.string.sign_in), vm.busy || id.isBlank() || password.isBlank(), Mark.Arrow) { vm.login(id, password); password = "" }
        }
        Text(stringResource(R.string.forgot_password), color = Muted, fontSize = 14.sp, lineHeight = 22.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp))
    }
}

@Composable private fun DriverHome(vm: SstViewModel) {
    val working = vm.home?.get("working") == true
    val context = LocalContext.current
    var confirm by remember { mutableStateOf(false) }
    var permissionAction by rememberSaveable { mutableStateOf("punch") }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        if (permissionAction == "location") vm.checkLocation() else vm.punch()
    }
    fun requestLocation(action: String) { permissionAction = action; launcher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)) }
    PageColumn {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(LocalDate.now(Island).format(DateTimeFormatter.ofPattern("EEEE, d MMMM", Locale.forLanguageTag(AppLanguage.code(context)))).replaceFirstChar { it.titlecase(Locale.forLanguageTag(AppLanguage.code(context))) }, color = Muted, fontSize = 14.sp)
            Text(stringResource(R.string.greeting, vm.home?.get("name").toString()), fontSize = 27.sp, fontWeight = FontWeight.Bold, lineHeight = 34.sp, letterSpacing = (-0.7).sp)
        }
        Surface(color = Navy, shape = RoundedCornerShape(28.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(25.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(R.string.your_workday), color = Color(0xFF9EB9C4), fontSize = 11.sp, letterSpacing = 1.7.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    Box(Modifier.size(44.dp).background(Color.White.copy(alpha = 0.08f), CircleShape), contentAlignment = Alignment.Center) { Glyph(Mark.Clock, Color(0xFF9CE0C9), 24.dp) }
                }
                Surface(color = if (working) Color(0xFF244D48) else Color(0xFF29434F), shape = CircleShape) {
                    Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.size(7.dp).background(if (working) Color(0xFF8BE0B7) else Color(0xFFC3D0D5), CircleShape))
                        Text(stringResource(if (working) R.string.on_duty else R.string.off_duty), color = if (working) Color(0xFFABEDD1) else Color(0xFFD8E4E7), fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.6.sp)
                    }
                }
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(stringResource(if (working) R.string.working_title else R.string.ready_title), color = Color.White, fontSize = 29.sp, fontWeight = FontWeight.Bold, lineHeight = 35.sp, letterSpacing = (-0.8).sp)
                    Text(stringResource(if (working) R.string.working_body else R.string.ready_body), color = Color(0xFFBFD3D8), fontSize = 17.sp, lineHeight = 25.sp)
                }
                Button(onClick = { confirm = true }, enabled = !vm.busy, modifier = Modifier.fillMaxWidth().heightIn(min = 76.dp), shape = RoundedCornerShape(20.dp), colors = ButtonDefaults.buttonColors(containerColor = if (working) Color(0xFFEFAB79) else Color(0xFF9CE0C9), contentColor = Navy)) {
                    Glyph(if (working) Mark.Exit else Mark.Check, Navy, 25.dp)
                    Text(stringResource(if (working) R.string.check_out else R.string.check_in), Modifier.weight(1f).padding(horizontal = 10.dp), fontSize = 22.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                    Glyph(Mark.Arrow, Navy, 23.dp)
                }
            }
        }
        OutlinedButton(onClick = { requestLocation("location") }, enabled = !vm.busy, shape = RoundedCornerShape(17.dp), border = BorderStroke(1.dp, Line), modifier = Modifier.fillMaxWidth().heightIn(min = 58.dp)) {
            Glyph(Mark.Pin, Teal, 20.dp); Spacer(Modifier.width(10.dp)); Text(stringResource(R.string.check_location), color = Teal, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
        }
        vm.locationCheck?.let { location ->
            val allowed = location["allowed"] == true
            val quality = location["quality"] as? String ?: "precise"
            Surface(color = if (allowed) Mint else Color(0xFFFFF0DE), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(stringResource(when { allowed -> R.string.location_allowed; quality == "mock" -> R.string.error_mock_location; quality == "stale" -> R.string.error_stale_location; quality != "precise" -> R.string.location_needs_accuracy; else -> R.string.location_outside }), fontWeight = FontWeight.Bold, color = if (allowed) Teal else Color(0xFF885B20))
                    Text(stringResource(R.string.location_detail, localizedSiteName(context, location["id"] as? String, location["name"].toString()), (location["distance"] as Number).toDouble().roundToInt(), (location["accuracy"] as Number).toDouble().roundToInt()), fontSize = 14.sp, color = Muted)
                    Text(stringResource(R.string.location_radius_checked, (location["radius"] as Number).toInt(), formattedDate(context, location["checkedAt"], "HH:mm:ss")), fontSize = 12.sp, color = Muted)
                    if (!allowed) Text(stringResource(if (quality == "precise") R.string.location_outside_help else R.string.error_accuracy), fontSize = 14.sp)
                    Text(stringResource(R.string.location_rechecked), fontSize = 12.sp, color = Muted)
                    TextButton(onClick = { Locations.find { it.id == location["id"] }?.let { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(it.url))) } }) { Text(stringResource(R.string.open_map)) }
                }
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            SectionLabel(R.string.approved_locations)
            Text(stringResource(R.string.approved_locations_help), color = Muted, fontSize = 14.sp, lineHeight = 21.sp)
            Surface(color = Color.White, shape = RoundedCornerShape(22.dp), border = BorderStroke(1.dp, Line)) {
                Column {
                    Locations.forEachIndexed { index, choice ->
                        val site = vm.sites.find { it["id"] == choice.id }
                        Row(Modifier.fillMaxWidth().clickable { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(choice.url))) }.padding(17.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(42.dp).background(Canvas, RoundedCornerShape(13.dp)), contentAlignment = Alignment.Center) { Glyph(choice.mark, Navy, 22.dp) }
                            Column(Modifier.weight(1f).padding(horizontal = 13.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(stringResource(choice.label), fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                                Text(if (site?.get("enabled") == true) stringResource(R.string.radius_label, (site["radiusMeters"] as? Number)?.toInt() ?: 150) else stringResource(R.string.site_disabled), fontSize = 12.sp, color = if (site?.get("enabled") == true) Teal else Muted)
                            }
                            Glyph(Mark.Arrow, Muted, 17.dp)
                        }
                        if (index != Locations.lastIndex) HorizontalDivider(Modifier.padding(start = 72.dp), color = Line)
                    }
                }
            }
        }
        Text(stringResource(R.string.gps_note), color = Muted, fontSize = 12.sp, lineHeight = 19.sp)
        TextButton(onClick = vm::refresh, enabled = !vm.busy, modifier = Modifier.align(Alignment.CenterHorizontally)) { Glyph(Mark.Refresh, Teal, 17.dp); Spacer(Modifier.width(8.dp)); Text(stringResource(R.string.refresh)) }
    }
    if (confirm) AlertDialog(onDismissRequest = { confirm = false }, icon = { Glyph(if (working) Mark.Exit else Mark.Clock, Teal, 32.dp) }, title = { Text(stringResource(if (working) R.string.confirm_out_title else R.string.confirm_in_title)) }, text = { Text(stringResource(if (working) R.string.confirm_out_body else R.string.confirm_in_body)) }, confirmButton = { TextButton(onClick = { confirm = false; requestLocation("punch") }) { Text(stringResource(R.string.confirm)) } }, dismissButton = { TextButton(onClick = { confirm = false }) { Text(stringResource(R.string.cancel)) } })
}

@Composable private fun HistoryScreen(vm: SstViewModel) {
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(22.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Text(stringResource(R.string.history), fontSize = 29.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.8).sp)
                Text(stringResource(R.string.history_intro), color = Muted, fontSize = 16.sp)
                TextButton(onClick = { vm.loadHistory() }, enabled = !vm.busy) { Text(stringResource(R.string.refresh)) }
                Surface(color = Mint, shape = RoundedCornerShape(16.dp)) { Row(Modifier.padding(15.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) { Glyph(Mark.Shield, Teal, 20.dp); Text(stringResource(R.string.history_privacy), fontSize = 13.sp, lineHeight = 20.sp, color = Teal) } }
            }
        }
        if (vm.history.isEmpty() && !vm.busy) item { EmptyState(R.string.history_empty_title, R.string.history_empty_body) }
        items(vm.history, key = { it["id"].toString() }) { ShiftCard(it, false) }
        if (vm.next != null) item { ActionButton(stringResource(R.string.previous_records), vm.busy, Mark.History) { vm.loadHistory(true) } }
    }
}

@Composable private fun ShiftCard(row: Map<String, Any?>, admin: Boolean) {
    val context = LocalContext.current
    val closed = row["endedAt"] != null
    WhiteCard {
        if (row["demo"] == true) Surface(color = Color(0xFFFFF0DE), shape = RoundedCornerShape(10.dp)) {
            Text(stringResource(R.string.demo_record), Modifier.padding(10.dp), color = Color(0xFF885B20), fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
        if (admin) Text("${row["name"]} · ${row["employeeId"]}", fontWeight = FontWeight.Bold, fontSize = 18.sp)
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(formattedDate(context, row["startedAt"], "EEE, d MMM yyyy"), fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.weight(1f))
            if (row["minutes"] != null) Surface(color = Mint, shape = RoundedCornerShape(10.dp)) { Text(durationText(row["minutes"]), Modifier.padding(horizontal = 10.dp, vertical = 7.dp), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Teal) }
        }
        HorizontalDivider(color = Line)
        TimelinePoint(R.string.entry, formattedDate(context, row["startedAt"], "d MMM · HH:mm"), localizedSiteName(context, row["entrySiteId"] as? String, row["entrySite"].toString()), Teal)
        TimelinePoint(R.string.exit, if (closed) formattedDate(context, row["endedAt"], "d MMM · HH:mm") else stringResource(R.string.attendance_in_progress), row["exitSite"]?.let { localizedSiteName(context, row["exitSiteId"] as? String, it.toString()) }, if (closed) Navy else Muted)
        if (!closed) Text(stringResource(R.string.open_shift), color = Teal, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable private fun TimelinePoint(@StringRes label: Int, time: String, location: String?, color: Color) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top) {
        Box(Modifier.padding(top = 5.dp).size(9.dp).background(color, CircleShape))
        Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { Text(stringResource(label), fontSize = 13.sp, color = Muted, modifier = Modifier.weight(1f)); Text(time, fontSize = 14.sp, fontWeight = FontWeight.Medium) }
            location?.let { Text(it, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = color) }
        }
    }
}

@Composable private fun AdminHome(vm: SstViewModel, navigate: (Screen) -> Unit) {
    PageColumn {
        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) { Text(stringResource(R.string.admin_intro), fontSize = 29.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.8).sp); Text(stringResource(R.string.admin_help), color = Muted, fontSize = 16.sp, lineHeight = 24.sp) }
        AdminTile(R.string.report_title, R.string.report_subtitle, Mark.Clock, vm.busy) { navigate(Screen.Report) }
        AdminTile(R.string.manage_drivers, R.string.manage_drivers_body, Mark.User, vm.busy) { navigate(Screen.DriverList) }
        AdminTile(R.string.create_driver, R.string.create_driver_body, Mark.User, vm.busy) { navigate(Screen.Drivers) }
        AdminTile(R.string.manage_locations, R.string.manage_locations_body, Mark.Pin, vm.busy) { navigate(Screen.Sites); vm.loadSites() }
    }
}

@Composable private fun DriverDirectory(vm: SstViewModel) {
    val context = LocalContext.current
    var search by rememberSaveable { mutableStateOf("") }
    var editing by remember { mutableStateOf<Map<String, Any?>?>(null) }
    var removing by remember { mutableStateOf<Map<String, Any?>?>(null) }
    var resetting by remember { mutableStateOf<Map<String, Any?>?>(null) }
    var receipt by remember { mutableStateOf<PasswordReceipt?>(null) }
    LaunchedEffect(Unit) { vm.loadDrivers() }
    val rows = vm.drivers.filter { search.isBlank() || it["name"].toString().contains(search, true) || it["employeeId"].toString().contains(search, true) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(22.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        item { Text(stringResource(R.string.manage_drivers), fontSize = 29.sp, fontWeight = FontWeight.Bold) }
        item { Text(stringResource(R.string.manage_drivers_body), color = Muted, fontSize = 15.sp) }
        item { Field(R.string.search_drivers, search) { search = it } }
        item { TextButton(onClick = vm::loadDrivers, enabled = !vm.busy) { Text(stringResource(R.string.refresh)) } }
        if (rows.isEmpty() && !vm.busy) item { EmptyState(R.string.no_drivers) }
        items(rows, key = { it["uid"].toString() }) { driver ->
            WhiteCard {
                Text(driver["name"].toString(), fontWeight = FontWeight.Bold, fontSize = 20.sp)
                Text(driver["employeeId"].toString(), color = Muted)
                Text(stringResource(if (driver["active"] == true) R.string.driver_active else R.string.driver_suspended), color = if (driver["active"] == true) Teal else Color(0xFF885B20), fontWeight = FontWeight.Bold)
                if (driver["working"] == true) Text(stringResource(R.string.error_driver_open_shift), color = Muted, fontSize = 13.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedButton(onClick = { editing = driver }, enabled = !vm.busy) { Text(stringResource(R.string.edit_driver)) }
                    TextButton(onClick = { removing = driver }, enabled = !vm.busy && driver["working"] != true) { Text(stringResource(R.string.remove_driver), color = Color(0xFF9B352D)) }
                }
                OutlinedButton(onClick = { vm.clearMessage(); resetting = driver }, enabled = !vm.busy, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.change_driver_password)) }
            }
        }
    }
    editing?.let { driver ->
        var name by remember(driver["uid"]) { mutableStateOf(driver["name"].toString()) }
        var active by remember(driver["uid"]) { mutableStateOf(driver["active"] == true) }
        AlertDialog(
            onDismissRequest = { if (!vm.busy) editing = null }, title = { Text(stringResource(R.string.edit_driver)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Text(driver["employeeId"].toString(), fontWeight = FontWeight.Bold)
                    Field(R.string.full_name, name) { name = it }
                    Row(verticalAlignment = Alignment.CenterVertically) { Text(stringResource(R.string.driver_access_enabled), Modifier.weight(1f)); Switch(active, { active = it }, enabled = !vm.busy && driver["working"] != true) }
                    Text(stringResource(R.string.driver_id_fixed), fontSize = 12.sp, color = Muted)
                    if (vm.messageIsError) vm.message?.let { Text(it, color = Color(0xFF9B352D), fontSize = 13.sp) }
                }
            },
            confirmButton = { TextButton(onClick = { vm.updateDriver(driver["uid"].toString(), name, active) { editing = null } }, enabled = !vm.busy && name.trim().length in 2..100) { Text(stringResource(R.string.save_driver)) } },
            dismissButton = { TextButton(onClick = { editing = null }, enabled = !vm.busy) { Text(stringResource(R.string.cancel)) } }
        )
    }
    removing?.let { driver ->
        AlertDialog(onDismissRequest = { if (!vm.busy) removing = null }, title = { Text(stringResource(R.string.remove_driver_title, driver["name"].toString())) },
            text = { Column(verticalArrangement = Arrangement.spacedBy(12.dp)) { Text(stringResource(R.string.remove_driver_body)); if (vm.messageIsError) vm.message?.let { Text(it, color = Color(0xFF9B352D), fontSize = 13.sp) } } },
            confirmButton = { TextButton(onClick = { vm.removeDriver(driver["uid"].toString()) { removing = null } }, enabled = !vm.busy) { Text(stringResource(R.string.remove_driver), color = Color(0xFF9B352D)) } },
            dismissButton = { TextButton(onClick = { removing = null }, enabled = !vm.busy) { Text(stringResource(R.string.cancel)) } })
    }
    resetting?.let { driver ->
        var newPassword by remember(driver["uid"]) { mutableStateOf("") }
        var adminPassword by remember(driver["uid"]) { mutableStateOf("") }
        var show by remember { mutableStateOf(false) }
        var lastPassword by remember { mutableStateOf("") }
        var requestId by remember { mutableStateOf(UUID.randomUUID().toString()) }
        AlertDialog(onDismissRequest = { if (!vm.busy) resetting = null }, title = { Text(stringResource(R.string.change_driver_password)) },
            text = { Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(13.dp)) {
                Text(driver["name"].toString(), fontWeight = FontWeight.Bold)
                Text(stringResource(R.string.password_privacy), fontSize = 12.sp, color = Muted)
                Field(R.string.new_driver_password, newPassword, secret = !show) { newPassword = it }
                Row(verticalAlignment = Alignment.CenterVertically) { Text(stringResource(R.string.show_new_password), Modifier.weight(1f), fontSize = 13.sp); Switch(show, { show = it }) }
                TextButton(onClick = { newPassword = UUID.randomUUID().toString().replace("-", "").take(20) }, enabled = !vm.busy) { Text(stringResource(R.string.generate_password)) }
                Field(R.string.administrator_password, adminPassword, secret = true) { adminPassword = it }
                if (vm.messageIsError) vm.message?.let { Text(it, color = Color(0xFF9B352D), fontSize = 13.sp) }
            } },
            confirmButton = { TextButton(onClick = {
                val selected = newPassword
                if (selected != lastPassword) { requestId = UUID.randomUUID().toString(); lastPassword = selected }
                vm.resetDriverPassword(driver["uid"].toString(), selected, adminPassword, requestId) { audited -> resetting = null; receipt = PasswordReceipt(selected, audited) }
                adminPassword = ""
            }, enabled = !vm.busy && newPassword.length in 8..128 && adminPassword.isNotEmpty()) { Text(stringResource(R.string.change_driver_password)) } },
            dismissButton = { TextButton(onClick = { resetting = null }, enabled = !vm.busy) { Text(stringResource(R.string.cancel)) } })
    }
    receipt?.let { result ->
        var show by remember(result.password) { mutableStateOf(false) }
        var copied by remember(result.password) { mutableStateOf(false) }
        AlertDialog(onDismissRequest = { receipt = null }, title = { Text(stringResource(R.string.message_password_changed)) },
            text = { Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                OutlinedTextField(value = result.password, onValueChange = {}, readOnly = true, label = { Text(stringResource(R.string.new_driver_password)) }, visualTransformation = if (show) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
                Row(verticalAlignment = Alignment.CenterVertically) { Text(stringResource(R.string.show_new_password), Modifier.weight(1f), fontSize = 13.sp); Switch(show, { show = it }) }
                Text(stringResource(R.string.password_receipt_help), fontSize = 12.sp, color = Muted)
                if (!result.auditConfirmed) Text(stringResource(R.string.password_audit_pending), fontSize = 12.sp, color = Color(0xFF9B352D))
            } },
            confirmButton = { TextButton(onClick = { receipt = null }) { Text(stringResource(R.string.okay)) } },
            dismissButton = { TextButton(onClick = {
                val clip = ClipData.newPlainText("SST", result.password)
                if (Build.VERSION.SDK_INT >= 33) clip.description.extras = PersistableBundle().apply { putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true) }
                context.getSystemService(ClipboardManager::class.java).setPrimaryClip(clip); copied = true
            }) { Text(stringResource(if (copied) R.string.password_copied else R.string.copy_new_password)) } })
    }
}

@Composable private fun AdminTile(@StringRes title: Int, @StringRes body: Int, icon: Mark, busy: Boolean, action: () -> Unit) {
    Surface(onClick = action, enabled = !busy, shape = RoundedCornerShape(24.dp), color = Color.White, border = BorderStroke(1.dp, Line)) {
        Row(Modifier.fillMaxWidth().padding(22.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Box(Modifier.size(52.dp).background(Mint, RoundedCornerShape(17.dp)), contentAlignment = Alignment.Center) { Glyph(icon, Teal, 27.dp) }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(7.dp)) { Text(stringResource(title), fontSize = 19.sp, fontWeight = FontWeight.Bold); Text(stringResource(body), color = Muted, fontSize = 13.sp, lineHeight = 20.sp) }
            Glyph(Mark.Arrow, Muted, 18.dp)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable private fun ReportScreen(vm: SstViewModel) {
    var day by rememberSaveable { mutableStateOf(LocalDate.now(Island).toString()) }
    var calendar by remember { mutableStateOf(false) }
    val context = LocalContext.current
    LaunchedEffect(Unit) { vm.loadReport(day) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(22.dp), verticalArrangement = Arrangement.spacedBy(18.dp)) {
        item { Text(stringResource(R.string.report_title), fontSize = 29.sp, fontWeight = FontWeight.Bold) }
        item { TextButton(onClick = { vm.loadReport(day) }, enabled = !vm.busy) { Text(stringResource(R.string.refresh)) } }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(onClick = { day = LocalDate.now(Island).toString(); vm.loadReport(day) }, enabled = !vm.busy) { Text(stringResource(R.string.report_today)) }
                OutlinedButton(onClick = { day = LocalDate.now(Island).minusDays(1).toString(); vm.loadReport(day) }, enabled = !vm.busy) { Text(stringResource(R.string.report_yesterday)) }
            }
        }
        item {
            OutlinedButton(onClick = { calendar = true }, enabled = !vm.busy, shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, Line), modifier = Modifier.fillMaxWidth().heightIn(min = 58.dp)) { Glyph(Mark.Calendar, Teal, 21.dp); Text(LocalDate.parse(day).format(DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.forLanguageTag(AppLanguage.code(context)))), Modifier.weight(1f), color = Navy); Glyph(Mark.Chevron, Muted, 18.dp) }
        }
        item { Surface(color = Navy, shape = RoundedCornerShape(24.dp), modifier = Modifier.fillMaxWidth()) { Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) { Text(stringResource(R.string.team_total), color = Color(0xFFBFD3D8), fontSize = 15.sp); Text(durationText(vm.total), color = Color.White, fontSize = 35.sp, fontWeight = FontWeight.Bold) } } }
        val samples = vm.report.filter { it["demo"] == true }
        if (samples.isNotEmpty()) item {
            Surface(color = Color(0xFFFFF0DE), shape = RoundedCornerShape(20.dp)) {
                Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(stringResource(R.string.demo_total), fontWeight = FontWeight.Bold)
                    Text(durationText(samples.sumOf { (it["minutes"] as Number).toLong() }), fontSize = 26.sp, fontWeight = FontWeight.Bold)
                    Text(stringResource(R.string.demo_excluded), fontSize = 13.sp)
                }
            }
        }
        if (vm.report.isNotEmpty()) item { SectionLabel(R.string.per_driver) }
        vm.report.filter { it["demo"] != true }.groupBy { it["employeeId"] }.forEach { (_, shifts) -> item { Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(15.dp)).background(Color.White).padding(17.dp), verticalAlignment = Alignment.CenterVertically) { Text(shifts.first()["name"].toString(), Modifier.weight(1f), fontWeight = FontWeight.SemiBold); Text(durationText(shifts.sumOf { (it["minutes"] as Number).toLong() }), color = Teal, fontWeight = FontWeight.Bold) } } }
        item { Text(stringResource(R.string.report_note), color = Muted, fontSize = 12.sp, lineHeight = 19.sp) }
        if (vm.report.isEmpty() && !vm.busy) item { EmptyState(R.string.report_empty) }
        if (vm.report.isNotEmpty()) item { SectionLabel(R.string.shift_records) }
        items(vm.report, key = { it["id"].toString() }) { ShiftCard(it, true) }
    }
    if (calendar) {
        val picker = rememberDatePickerState(initialSelectedDateMillis = LocalDate.parse(day).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli())
        DatePickerDialog(onDismissRequest = { calendar = false }, confirmButton = { TextButton(onClick = { picker.selectedDateMillis?.let { day = Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString(); vm.loadReport(day) }; calendar = false }) { Text(stringResource(R.string.confirm)) } }, dismissButton = { TextButton(onClick = { calendar = false }) { Text(stringResource(R.string.cancel)) } }) { DatePicker(state = picker) }
    }
}

@Composable private fun DriverForm(vm: SstViewModel) {
    var id by rememberSaveable { mutableStateOf("") }; var name by rememberSaveable { mutableStateOf("") }; var password by remember { mutableStateOf("") }
    PageColumn {
        Text(stringResource(R.string.create_driver), fontSize = 29.sp, fontWeight = FontWeight.Bold)
        Text(stringResource(R.string.create_driver_body), color = Muted, fontSize = 16.sp)
        WhiteCard {
            Field(R.string.unique_id, id) { id = it }; Field(R.string.full_name, name) { name = it }; Field(R.string.new_password, password, secret = true) { password = it }
            ActionButton(stringResource(R.string.create_account), vm.busy || id.isBlank() || name.isBlank() || password.length < 8, Mark.User) { vm.createDriver(id, name, password) { id = ""; name = ""; password = "" } }
        }
        Text(stringResource(R.string.account_delivery), color = Muted, fontSize = 14.sp, lineHeight = 22.sp)
    }
}

@Composable private fun SiteForm(vm: SstViewModel) {
    var id by rememberSaveable { mutableStateOf("sst-office") }
    var lat by rememberSaveable { mutableStateOf("") }; var lon by rememberSaveable { mutableStateOf("") }; var radius by rememberSaveable { mutableStateOf("150") }; var enabled by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(id, vm.sites) {
        val site = vm.sites.find { it["id"] == id }
        lat = site?.get("latitude")?.toString() ?: ""; lon = site?.get("longitude")?.toString() ?: ""
        radius = site?.get("radiusMeters")?.toString() ?: "150"; enabled = site?.get("enabled") == true
    }
    PageColumn {
        Text(stringResource(R.string.manage_locations), fontSize = 29.sp, fontWeight = FontWeight.Bold)
        Locations.forEach { choice ->
            Surface(onClick = { id = choice.id }, enabled = !vm.busy, shape = RoundedCornerShape(17.dp), color = if (id == choice.id) Mint else Color.White, border = BorderStroke(1.dp, if (id == choice.id) Teal else Line)) {
                Row(Modifier.fillMaxWidth().padding(17.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) { Glyph(choice.mark, Teal, 22.dp); Text(stringResource(choice.label), Modifier.weight(1f), fontWeight = FontWeight.SemiBold); if (id == choice.id) Glyph(Mark.Check, Teal, 18.dp) }
            }
        }
        Text(stringResource(R.string.location_settings_help), color = Muted, fontSize = 14.sp, lineHeight = 22.sp)
        WhiteCard {
            Field(R.string.latitude, lat, numeric = true) { lat = it }; Field(R.string.longitude, lon, numeric = true) { lon = it }; Field(R.string.radius, radius, numeric = true) { radius = it }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { Text(stringResource(R.string.site_enabled), Modifier.weight(1f), fontSize = 16.sp); Switch(enabled, { enabled = it }, enabled = !vm.busy) }
            ActionButton(stringResource(R.string.save_location), vm.busy, Mark.Check) { vm.saveSite(id, lat, lon, radius, enabled) }
        }
    }
}

@Composable private fun WhiteCard(content: @Composable ColumnScope.() -> Unit) {
    Surface(color = Color.White, shape = RoundedCornerShape(24.dp), border = BorderStroke(1.dp, Line), modifier = Modifier.fillMaxWidth()) { Column(Modifier.padding(21.dp), verticalArrangement = Arrangement.spacedBy(18.dp), content = content) }
}
@Composable private fun Field(@StringRes label: Int, value: String, secret: Boolean = false, numeric: Boolean = false, change: (String) -> Unit) {
    OutlinedTextField(value = value, onValueChange = change, label = { Text(stringResource(label)) }, singleLine = true, shape = RoundedCornerShape(15.dp), modifier = Modifier.fillMaxWidth(), visualTransformation = if (secret) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None, keyboardOptions = KeyboardOptions(keyboardType = if (secret) KeyboardType.Password else if (numeric) KeyboardType.Ascii else KeyboardType.Text))
}
@Composable private fun ActionButton(label: String, disabled: Boolean, icon: Mark, action: () -> Unit) {
    Button(onClick = action, enabled = !disabled, modifier = Modifier.fillMaxWidth().heightIn(min = 60.dp), shape = RoundedCornerShape(17.dp), contentPadding = PaddingValues(horizontal = 18.dp, vertical = 14.dp)) { Text(label, Modifier.weight(1f), fontSize = 18.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center); Glyph(icon, if (disabled) Muted else Color.White, 21.dp) }
}
@Composable private fun SectionLabel(@StringRes label: Int) { Text(stringResource(label), color = Muted, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = 1.5.sp) }
@Composable private fun EmptyState(@StringRes title: Int, @StringRes body: Int? = null) {
    Column(Modifier.fillMaxWidth().padding(vertical = 38.dp, horizontal = 18.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(15.dp)) {
        Box(Modifier.size(78.dp).background(Mint, RoundedCornerShape(25.dp)), contentAlignment = Alignment.Center) { Glyph(Mark.History, Teal, 35.dp) }
        Text(stringResource(title), fontSize = 20.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        body?.let { Text(stringResource(it), fontSize = 15.sp, color = Muted, lineHeight = 23.sp, textAlign = TextAlign.Center) }
    }
}
@Composable private fun SetupScreen() { PageColumn { EmptyState(R.string.setup_title, R.string.setup_body) } }
@Composable private fun durationText(value: Any?): String { val m = (value as? Number)?.toLong() ?: 0L; return stringResource(R.string.duration, m / 60, m % 60) }
private fun formattedDate(context: Context, value: Any?, pattern: String): String = (value as? Number)?.let { Instant.ofEpochMilli(it.toLong()).atZone(Island).format(DateTimeFormatter.ofPattern(pattern, Locale.forLanguageTag(AppLanguage.code(context)))).replaceFirstChar { c -> c.titlecase(Locale.forLanguageTag(AppLanguage.code(context))) } } ?: ""
