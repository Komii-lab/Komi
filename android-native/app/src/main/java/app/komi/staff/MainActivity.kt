package app.komi.staff

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.ViewModelProvider
import app.komi.staff.background.NotificationHelper
import app.komi.staff.ui.KomiRootApp
import app.komi.staff.ui.theme.KomiTheme
import app.komi.staff.viewmodel.AppSection
import app.komi.staff.viewmodel.InAppBanner
import app.komi.staff.viewmodel.MainViewModel
import kotlinx.coroutines.flow.MutableSharedFlow
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : ComponentActivity() {

    private val mainViewModel: MainViewModel by lazy {
        ViewModelProvider(this)[MainViewModel::class.java]
    }

    private var wasPaused = false

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val btGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            grants[Manifest.permission.BLUETOOTH_CONNECT] == true
        } else {
            true
        }
        if (btGranted) {
            mainViewModel.refreshPairedPrinters()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configureDarkEdgeToEdge()
        NotificationHelper.ensureChannel(this)
        requestOperationalPermissions()
        handleNavigationIntent(intent)

        setContent {
            KomiTheme {
                KomiRootApp(viewModel = mainViewModel)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleNavigationIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        isForeground.set(true)
        if (wasPaused) {
            wasPaused = false
            val state = mainViewModel.uiState.value
            if (state.session != null && !state.isOffline) {
                mainViewModel.refreshAll(silent = true)
            }
        }
    }

    override fun onPause() {
        isForeground.set(false)
        wasPaused = true
        super.onPause()
    }

    private fun configureDarkEdgeToEdge() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        window.statusBarColor = Color.TRANSPARENT
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.parseColor("#1C1917")
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false
    }

    private fun requestOperationalPermissions() {
        val needed = mutableListOf<String>()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                needed.add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.BLUETOOTH_SCAN
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                needed.add(Manifest.permission.BLUETOOTH_SCAN)
            }
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.BLUETOOTH_CONNECT
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                needed.add(Manifest.permission.BLUETOOTH_CONNECT)
            }
        }

        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        }
    }

    private fun handleNavigationIntent(intent: Intent?) {
        val rawSection = intent?.getStringExtra(EXTRA_SECTION) ?: return
        val target = AppSection.values().firstOrNull {
            it.name.equals(rawSection.trim(), ignoreCase = true)
        } ?: return

        navEvents.tryEmit(target)
        if (mainViewModel.uiState.value.session != null) {
            mainViewModel.selectSection(target)
        }
        intent.removeExtra(EXTRA_SECTION)
    }

    companion object {
        const val EXTRA_SECTION = "section"
        const val EXTRA_SUB = "sub"

        val navEvents = MutableSharedFlow<AppSection>(extraBufferCapacity = 4)
        val inAppBannerEvents = MutableSharedFlow<InAppBanner>(extraBufferCapacity = 4)
        val isForeground = AtomicBoolean(false)
    }
}
