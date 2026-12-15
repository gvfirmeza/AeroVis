package com.aerovis.tv

import android.app.Presentation
import android.content.Intent
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.MotionEvent
import android.view.WindowManager
import androidx.car.app.AppManager
import androidx.car.app.CarAppService
import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.Session
import androidx.car.app.SurfaceCallback
import androidx.car.app.SurfaceContainer
import androidx.car.app.model.Action
import androidx.car.app.model.ActionStrip
import androidx.car.app.model.Template
import androidx.car.app.navigation.model.NavigationTemplate
import androidx.car.app.validation.HostValidator
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner

/**
 * Android Auto: shows the visualizer on the car's screen.
 *
 * Android Auto only lets navigation apps draw freely on the car's screen, so this
 * app registers as one (sideloaded, with Android Auto's "Unknown sources" developer
 * option on). The page runs in a WebView inside a Presentation on a private virtual
 * display whose output is the surface Android Auto gives us.
 */
class CarVisService : CarAppService() {
    // sideloaded and not on the Play Store: any Android Auto host may connect
    override fun createHostValidator(): HostValidator = HostValidator.ALLOW_ALL_HOSTS_VALIDATOR

    override fun onCreateSession(): Session = object : Session() {
        override fun onCreateScreen(intent: Intent): Screen = CarVisScreen(carContext)
    }
}

class CarVisScreen(ctx: CarContext) : Screen(ctx) {

    private val main = Handler(Looper.getMainLooper())
    private var display: VirtualDisplay? = null
    private var presentation: Presentation? = null
    private var vis: VisWeb? = null
    private var media: MediaBridge? = null

    private val surfaceCallback = object : SurfaceCallback {
        override fun onSurfaceAvailable(c: SurfaceContainer) {
            val surface = c.surface ?: return
            release()
            Log.i("AeroVis", "car surface ${c.width}x${c.height} @${c.dpi}dpi")
            val dm = carContext.getSystemService(DisplayManager::class.java)
            val vd = dm.createVirtualDisplay(
                "AeroVis", c.width, c.height, c.dpi, surface,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY,
            )
            display = vd
            val m = MediaBridge(carContext) { json -> vis?.pushNowPlaying(json) }
            media = m
            val p = Presentation(carContext, vd.display, android.R.style.Theme_DeviceDefault_NoActionBar_Fullscreen)
            val v = VisWeb(p.context, "index.html?car=1") { cmd -> m.control(cmd) }
            vis = v
            p.setContentView(v.view)
            p.window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            try {
                p.show()
                presentation = p
            } catch (e: Exception) {
                Log.e("AeroVis", "could not show on the car's screen", e)
            }
            m.start()
        }

        override fun onSurfaceDestroyed(c: SurfaceContainer) = release()

        // a tap on the car's screen becomes a touch on the page
        override fun onClick(x: Float, y: Float) {
            main.post { vis?.let { tap(it, x, y) } }
        }

        // drag: scrolls the menu, when it is open
        override fun onScroll(dx: Float, dy: Float) {
            main.post { vis?.view?.evaluateJavascript("window.AeroVis&&window.AeroVis.scroll($dx,$dy)", null) }
        }
    }

    init {
        lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onCreate(owner: LifecycleOwner) {
                carContext.getCarService(AppManager::class.java).setSurfaceCallback(surfaceCallback)
            }
            override fun onDestroy(owner: LifecycleOwner) = release()
        })
    }

    private fun tap(v: VisWeb, x: Float, y: Float) {
        val t = SystemClock.uptimeMillis()
        for (action in intArrayOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
            val e = MotionEvent.obtain(t, t + if (action == MotionEvent.ACTION_UP) 50 else 0, action, x, y, 0)
            v.view.dispatchTouchEvent(e)
            e.recycle()
        }
    }

    private fun act(name: String) {
        vis?.view?.evaluateJavascript("window.AeroVis&&window.AeroVis.action('$name')", null)
    }

    private fun button(title: String, name: String) =
        Action.Builder().setTitle(title).setOnClickListener { act(name) }.build()

    override fun onGetTemplate(): Template {
        val strip = ActionStrip.Builder()
            .addAction(button("◀", "vis-prev"))
            .addAction(button("▶", "vis-next"))
            .addAction(button("Skin", "skin-next"))
            .addAction(button("Menu", "menu"))
            .build()
        // PAN lets drags reach onScroll
        val mapStrip = ActionStrip.Builder().addAction(Action.PAN).build()
        return NavigationTemplate.Builder()
            .setActionStrip(strip)
            .setMapActionStrip(mapStrip)
            .build()
    }

    private fun release() {
        media?.stop()
        media = null
        try { presentation?.dismiss() } catch (_: Exception) { }
        presentation = null
        vis?.destroy()
        vis = null
        display?.release()
        display = null
    }
}
