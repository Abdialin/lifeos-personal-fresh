package com.lifeos.companion

import java.util.Locale

/** Keep the existing JSON recovery picker while allowing explicitly requested images. */
internal object LifeOSFilePickerPolicy {
    private val imageMime = Regex("^image/[a-z0-9][a-z0-9.+-]{0,62}$")
    private val imageExtensions = setOf(".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif", ".avif")

    fun mimeType(acceptTypes: Array<out String>?): String {
        val imageRequested = acceptTypes.orEmpty().asSequence()
            .flatMap { it.split(',').asSequence() }
            .map { it.trim().lowercase(Locale.ROOT) }
            .any { it == "image/*" || imageMime.matches(it) || it in imageExtensions }
        return if (imageRequested) "image/*" else "application/json"
    }
}
