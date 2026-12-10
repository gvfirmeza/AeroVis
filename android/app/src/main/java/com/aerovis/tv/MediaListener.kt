package com.aerovis.tv

import android.service.notification.NotificationListenerService

/**
 * Does nothing on its own: existing and being granted notification access is what
 * lets the app read Spotify's media session. Grant it over ADB:
 *   adb shell cmd notification allow_listener com.aerovis.tv/com.aerovis.tv.MediaListener
 */
class MediaListener : NotificationListenerService()
