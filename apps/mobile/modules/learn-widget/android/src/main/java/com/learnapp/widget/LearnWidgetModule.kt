package com.learnapp.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LearnWidgetModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("LearnWidget")

    /** JSON do `src/features/widget/widget.ts` dựng; null khi đăng xuất. */
    Function("setData") { json: String? ->
      LearnWidgetProvider.save(context, json)
    }

    /** Launcher có cho app mời ghim widget không. */
    Function("canPin") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported
    }

    Function("pin") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        AppWidgetManager.getInstance(context)
          .requestPinAppWidget(ComponentName(context, LearnWidgetProvider::class.java), null, null)
      } else {
        false
      }
    }
  }
}
