package com.aerovis.tv

import android.service.dreams.DreamService

/**
 * Protetor de tela da TV: o mesmo visual, só em tela cheia, sem menu.
 * Qualquer botão do controle sai do protetor. Ativar pelo ADB:
 *   adb shell settings put secure screensaver_components com.aerovis.tv/.AeroDream
 */
class AeroDream : DreamService() {

    private var vis: VisWeb? = null
    private var media: MediaBridge? = null

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        isScreenBright = true
        val m = MediaBridge(this) { json -> vis?.pushNowPlaying(json) }
        media = m
        val v = VisWeb(this, "index.html?dream=1") { cmd -> m.control(cmd) }
        vis = v
        setContentView(v.view)
    }

    override fun onDreamingStarted() {
        super.onDreamingStarted()
        vis?.view?.onResume()
        media?.start()
    }

    override fun onDreamingStopped() {
        media?.stop()
        vis?.view?.onPause()
        super.onDreamingStopped()
    }

    override fun onDetachedFromWindow() {
        media?.stop()
        vis?.destroy()
        vis = null
        super.onDetachedFromWindow()
    }
}
