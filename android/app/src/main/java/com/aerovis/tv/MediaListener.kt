package com.aerovis.tv

import android.service.notification.NotificationListenerService

/**
 * Não faz nada sozinho: existir e estar liberado (acesso a notificações) é o que
 * permite ao app ler a sessão de mídia do Spotify. Liberar pelo ADB:
 *   adb shell cmd notification allow_listener com.aerovis.tv/com.aerovis.tv.MediaListener
 */
class MediaListener : NotificationListenerService()
