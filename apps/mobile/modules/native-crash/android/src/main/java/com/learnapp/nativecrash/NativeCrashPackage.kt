package com.learnapp.nativecrash

import android.content.Context
import android.os.SystemClock
import com.facebook.react.bridge.ReactMarker
import com.facebook.react.bridge.ReactMarkerConstants
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactNativeHostHandler

/**
 * Expo nuốt lỗi native: React bị huỷ nhưng tiến trình vẫn sống nên người dùng kẹt ở màn trắng.
 * Ném lại lỗi để Android đóng app như crash bình thường.
 */
class NativeCrashPackage : Package {
  override fun createReactNativeHostHandlers(context: Context): List<ReactNativeHostHandler> =
    listOf(NativeCrashHandler())
}

private class NativeCrashHandler : ReactNativeHostHandler {
  @Volatile
  private var contentAppearedAt = 0L

  private val markerListener = object : ReactMarker.MarkerListener {
    override fun logMarker(name: ReactMarkerConstants, tag: String?, instanceKey: Int) {
      if (name == ReactMarkerConstants.CONTENT_APPEARED) {
        contentAppearedAt = SystemClock.elapsedRealtime()
        ReactMarker.removeListener(this)
      }
    }
  }

  init {
    ReactMarker.addListener(markerListener)
  }

  override fun onReactInstanceException(useDeveloperSupport: Boolean, exception: Exception) {
    if (useDeveloperSupport || !updatesRecoveryEnded()) return
    throw exception
  }

  /** Trước mốc này expo-updates tự lo: thử bản cập nhật khác rồi mới crash. Xem ErrorRecovery.kt của nó. */
  private fun updatesRecoveryEnded() =
    contentAppearedAt > 0 && SystemClock.elapsedRealtime() - contentAppearedAt >= UPDATES_RECOVERY_MS

  private companion object {
    const val UPDATES_RECOVERY_MS = 10_000L
  }
}
