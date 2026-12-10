package com.aerovis.tv

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowInsets
import android.view.WindowManager

class MainActivity : Activity() {

    private lateinit var vis: VisWeb
    private lateinit var media: MediaBridge

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        media = MediaBridge(this) { json -> vis.pushNowPlaying(json) }
        vis = VisWeb(this, "index.html") { cmd -> media.control(cmd) }
        setContentView(vis.view)
        hideBars()
    }

    private fun hideBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.hide(WindowInsets.Type.systemBars())
        }
    }

    override fun onResume() {
        super.onResume()
        vis.view.onResume()
        media.start()
    }

    override fun onPause() {
        media.stop()
        vis.view.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        vis.destroy()
        super.onDestroy()
    }

    override fun dispatchKeyEvent(e: KeyEvent): Boolean {
        when (e.keyCode) {
            // Voltar: a página fecha o menu/controles; se não tinha nada aberto, sai do app
            KeyEvent.KEYCODE_BACK, KeyEvent.KEYCODE_ESCAPE -> {
                if (e.action == KeyEvent.ACTION_UP) vis.back { used -> if (!used) finish() }
                return true
            }
            // botão Menu do controle abre o menu da página
            KeyEvent.KEYCODE_MENU, KeyEvent.KEYCODE_SETTINGS -> {
                if (e.action == KeyEvent.ACTION_DOWN && e.repeatCount == 0) vis.key("m")
                return true
            }
            // teclas de mídia do controle vão direto pro Spotify
            KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE,
            KeyEvent.KEYCODE_MEDIA_NEXT, KeyEvent.KEYCODE_MEDIA_PREVIOUS, KeyEvent.KEYCODE_MEDIA_STOP,
            KeyEvent.KEYCODE_MEDIA_FAST_FORWARD, KeyEvent.KEYCODE_MEDIA_REWIND -> {
                media.forwardMediaKey(e)
                return true
            }
        }
        return super.dispatchKeyEvent(e)
    }
}
