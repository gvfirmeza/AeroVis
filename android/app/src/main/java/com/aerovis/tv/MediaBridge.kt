package com.aerovis.tv

import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import android.view.KeyEvent
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/**
 * Lê o que está tocando (Spotify ou outro app de música) pela sessão de mídia do
 * Android e manda comandos de volta. Ler a música exige o acesso a notificações,
 * liberado uma vez pelo ADB. Os comandos funcionam mesmo sem esse acesso.
 */
class MediaBridge(private val ctx: Context, private val push: (String) -> Unit) {

    private val main = Handler(Looper.getMainLooper())
    private val msm = ctx.getSystemService(MediaSessionManager::class.java)
    private val audio = ctx.getSystemService(AudioManager::class.java)
    private val listenerComp = ComponentName(ctx, MediaListener::class.java)
    private var controller: MediaController? = null
    private var listening = false
    private var artKey: String? = null
    private var artData: String? = null

    private val sessionsChanged = MediaSessionManager.OnActiveSessionsChangedListener { pick(it) }

    private val callback = object : MediaController.Callback() {
        override fun onMetadataChanged(metadata: MediaMetadata?) = send()
        override fun onPlaybackStateChanged(state: PlaybackState?) {
            send()
            // se outro app começou a tocar, troca pra ele
            if (state?.state == PlaybackState.STATE_PLAYING) refresh()
        }
        override fun onSessionDestroyed() {
            controller = null
            refresh()
        }
    }

    fun start() {
        if (listening) return
        try {
            msm.addOnActiveSessionsChangedListener(sessionsChanged, listenerComp, main)
            listening = true
            refresh()
        } catch (e: SecurityException) {
            Log.i("AeroVis", "sem acesso a notificações: não dá pra ler a música")
            send()
        }
    }

    fun stop() {
        if (listening) {
            try { msm.removeOnActiveSessionsChangedListener(sessionsChanged) } catch (_: Exception) { }
        }
        listening = false
        controller?.unregisterCallback(callback)
        controller = null
    }

    private fun refresh() {
        try {
            pick(msm.getActiveSessions(listenerComp))
        } catch (e: SecurityException) {
            send()
        }
    }

    private fun isPlaying(c: MediaController?) = c?.playbackState?.state.let {
        it == PlaybackState.STATE_PLAYING || it == PlaybackState.STATE_BUFFERING
    }

    private fun isSpotify(c: MediaController) = c.packageName.contains("spotify", ignoreCase = true)

    private fun pick(list: List<MediaController>?) {
        val l = list.orEmpty()
        val best = l.firstOrNull { isSpotify(it) && isPlaying(it) }
            ?: l.firstOrNull { isPlaying(it) }
            ?: l.firstOrNull { isSpotify(it) }
            ?: l.firstOrNull()
        if (best?.sessionToken != controller?.sessionToken) {
            controller?.unregisterCallback(callback)
            controller = best
            best?.registerCallback(callback, main)
        }
        send()
    }

    private fun send() {
        val c = controller
        val o = JSONObject()
        if (c == null) {
            o.put("title", "").put("artist", "").put("album", "").put("playing", false)
            push(o.toString())
            return
        }
        val m = c.metadata
        val st = c.playbackState
        fun str(vararg keys: String): String {
            for (k in keys) m?.getString(k)?.takeIf { it.isNotBlank() }?.let { return it }
            return ""
        }
        val title = str(MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
        val artist = str(MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE)
        val album = str(MediaMetadata.METADATA_KEY_ALBUM)
        val dur = m?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L
        val playing = isPlaying(c)
        var pos = st?.position ?: 0L
        if (st != null && playing && st.lastPositionUpdateTime > 0) {
            pos += ((SystemClock.elapsedRealtime() - st.lastPositionUpdateTime) * st.playbackSpeed).toLong()
        }
        o.put("title", title)
        o.put("artist", artist)
        o.put("album", album)
        o.put("playing", playing)
        o.put("position", maxOf(0L, pos) / 1000.0)
        o.put("duration", maxOf(0L, dur) / 1000.0)
        art(m, "$title|$artist")?.let { o.put("art", it) }
        push(o.toString())
    }

    /** capa do álbum: bitmap vira data URL (JPEG pequeno); se só tiver link, manda o link */
    private fun art(m: MediaMetadata?, track: String): String? {
        if (m == null) return null
        val bmp = m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
            ?: m.getBitmap(MediaMetadata.METADATA_KEY_ART)
            ?: m.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON)
        val uri = listOf(MediaMetadata.METADATA_KEY_ALBUM_ART_URI, MediaMetadata.METADATA_KEY_ART_URI, MediaMetadata.METADATA_KEY_DISPLAY_ICON_URI)
            .mapNotNull { m.getString(it) }
            .firstOrNull { it.startsWith("http") }
        val key = "$track|${bmp?.generationId ?: uri}"
        if (key == artKey) return artData
        artKey = key
        artData = when {
            bmp != null -> encode(bmp)
            uri != null -> uri
            else -> null
        }
        return artData
    }

    private fun encode(src: Bitmap): String? = try {
        val max = 320
        val s = minOf(1f, max.toFloat() / maxOf(src.width, src.height))
        val b = if (s < 1f) Bitmap.createScaledBitmap(src, (src.width * s).toInt(), (src.height * s).toInt(), true) else src
        val out = ByteArrayOutputStream()
        b.compress(Bitmap.CompressFormat.JPEG, 85, out)
        "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    } catch (e: Exception) {
        null
    }

    /** comandos vindos da página: play (alterna), next, prev, stop */
    fun control(cmd: String) {
        main.post {
            val c = controller
            if (c != null) {
                val t = c.transportControls
                when (cmd) {
                    "play" -> if (isPlaying(c)) t.pause() else t.play()
                    "next" -> t.skipToNext()
                    "prev" -> t.skipToPrevious()
                    "stop" -> t.pause()
                }
            } else {
                // sem acesso à sessão: manda a tecla de mídia pro app que estiver tocando
                val code = when (cmd) {
                    "play" -> KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
                    "next" -> KeyEvent.KEYCODE_MEDIA_NEXT
                    "prev" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS
                    "stop" -> KeyEvent.KEYCODE_MEDIA_PAUSE
                    else -> return@post
                }
                mediaKey(code)
            }
        }
    }

    fun mediaKey(code: Int) {
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }

    fun forwardMediaKey(e: KeyEvent) = audio.dispatchMediaKeyEvent(e)
}
