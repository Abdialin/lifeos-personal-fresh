package com.lifeos.companion

/** Strict filenames and byte caps for user-selected, byte-verified SAF exports. */
internal object LifeOSBackupPolicy {
    private val workspace = Regex("^LifeOS_v234_(android_local_before_adoption|server_revision_[0-9]+)\\.json$")
    private val photo = Regex("^LifeOS_meal_photos_[0-9]{8}_part_([1-9][0-9]{0,3})_of_([1-9][0-9]{0,3})\\.json$")

    fun byteLimit(filename: String): Int? {
        if (workspace.matches(filename)) return 10_000_000
        val match = photo.matchEntire(filename) ?: return null
        val part = match.groupValues[1].toIntOrNull() ?: return null
        val total = match.groupValues[2].toIntOrNull() ?: return null
        return if (total in 1..5000 && part in 1..total) 12_000_000 else null
    }
}
