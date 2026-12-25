package com.learnapp.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/**
 * Widget chuỗi ngày học. App ghi dữ liệu mỗi khi màn Học đổi; ở đây chỉ vẽ lại, không gọi mạng.
 * "Hôm nay đã học chưa" tính lúc vẽ, nên qua ngày mới mascot và nền tự đổi dù app không mở.
 */
class LearnWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    ids.forEach { draw(context, manager, it) }
  }

  override fun onAppWidgetOptionsChanged(
    context: Context,
    manager: AppWidgetManager,
    id: Int,
    options: Bundle,
  ) = draw(context, manager, id)

  companion object {
    private const val PREFS = "learn_widget"
    private const val KEY = "data"
    /** Từ bề ngang này (dp) mascot đứng cạnh chữ thay vì ở dưới. */
    private const val WIDE_DP = 220
    /** Từ giờ này mà chưa học thì mascot cau có nhắc sắp mất chuỗi. */
    private const val LATE_HOUR = 18

    private enum class Mood(val background: Int, val mascot: Int) {
      DONE(R.drawable.learn_widget_bg_done, R.drawable.learn_widget_mascot_excited),
      OPEN(R.drawable.learn_widget_bg_open, R.drawable.learn_widget_mascot_listening),
      LATE(R.drawable.learn_widget_bg_late, R.drawable.learn_widget_mascot_angry),
      LOST(R.drawable.learn_widget_bg_lost, R.drawable.learn_widget_mascot_sad),
    }

    fun save(context: Context, json: String?) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      if (prefs.getString(KEY, null) == json) return
      prefs.edit().putString(KEY, json).apply()
      val manager = AppWidgetManager.getInstance(context)
      manager.getAppWidgetIds(ComponentName(context, LearnWidgetProvider::class.java))
        .forEach { draw(context, manager, it) }
    }

    private fun day(offset: Int): String {
      val at = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, offset) }
      return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(at.time)
    }

    /** Chữ theo ngôn ngữ chọn trong app, không theo ngôn ngữ của máy. */
    private fun localized(context: Context, lang: String): Context {
      if (lang.isEmpty()) return context
      val config = Configuration(context.resources.configuration)
      config.setLocale(Locale.forLanguageTag(lang))
      return context.createConfigurationContext(config)
    }

    private fun draw(context: Context, manager: AppWidgetManager, id: Int) {
      val json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
      val data = runCatching { JSONObject(json!!) }.getOrNull()

      val texts = localized(context, data?.optString("lang").orEmpty())

      val lastDay = data?.optString("lastStudyDay").orEmpty()
      val today = lastDay >= day(0)
      val streak = if (lastDay >= day(-1)) data?.optInt("streak") ?: 0 else 0
      val due = data?.optInt("due") ?: 0
      val lesson = data?.optString("lessonTitle").orEmpty()
      val mood = when {
        today -> Mood.DONE
        streak > 0 && Calendar.getInstance().get(Calendar.HOUR_OF_DAY) >= LATE_HOUR -> Mood.LATE
        // Chưa có chuỗi: người mới hoặc vừa đăng xuất thì mời học, đã từng học thì nhớ.
        streak > 0 || lastDay.isEmpty() -> Mood.OPEN
        else -> Mood.LOST
      }

      val wide = manager.getAppWidgetOptions(id)
        .getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= WIDE_DP
      val views = RemoteViews(
        context.packageName,
        if (wide) R.layout.learn_widget_wide else R.layout.learn_widget,
      )
      views.setInt(R.id.learn_widget_root, "setBackgroundResource", mood.background)
      views.setImageViewResource(R.id.learn_widget_mascot, mood.mascot)
      views.setImageViewResource(
        R.id.learn_widget_flame,
        if (today) R.drawable.learn_widget_flame else R.drawable.learn_widget_flame_off,
      )
      views.setTextViewText(R.id.learn_widget_streak, streak.toString())
      views.setContentDescription(
        R.id.learn_widget_head,
        texts.getString(
          if (today) R.string.learn_widget_streak_done else R.string.learn_widget_streak_open,
          streak,
        ),
      )
      views.setTextViewText(
        R.id.learn_widget_text,
        texts.getString(
          when (mood) {
            Mood.DONE -> R.string.learn_widget_done
            Mood.LATE -> R.string.learn_widget_late
            Mood.LOST -> R.string.learn_widget_lost
            Mood.OPEN -> if (due > 0) R.string.learn_widget_review else R.string.learn_widget_learn
          },
        ),
      )
      if (wide) {
        views.setTextViewText(
          R.id.learn_widget_detail,
          if (due > 0) texts.getString(R.string.learn_widget_due, due) else lesson,
        )
      }

      val target = when {
        due > 0 -> "learn://review"
        lesson.isNotEmpty() -> data?.optString("lessonLink")
        else -> null
      }
      views.setOnClickPendingIntent(R.id.learn_widget_root, open(context, target))
      manager.updateAppWidget(id, views)
    }

    private fun open(context: Context, link: String?): PendingIntent {
      val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
      if (!link.isNullOrEmpty()) {
        intent.action = Intent.ACTION_VIEW
        intent.data = Uri.parse(link)
      }
      return PendingIntent.getActivity(
        context,
        0,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }
  }
}
