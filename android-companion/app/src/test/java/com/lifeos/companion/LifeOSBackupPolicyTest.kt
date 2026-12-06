package com.lifeos.companion

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LifeOSBackupPolicyTest {
    @Test fun existingWorkspaceNamesRetainTheirLimit() {
        assertEquals(10_000_000, LifeOSBackupPolicy.byteLimit("LifeOS_v234_android_local_before_adoption.json"))
        assertEquals(10_000_000, LifeOSBackupPolicy.byteLimit("LifeOS_v234_server_revision_12.json"))
        assertNull(LifeOSBackupPolicy.byteLimit("../LifeOS_v234_server_revision_12.json"))
    }
    @Test fun onlyBoundedPhotoPartNamesAreAccepted() {
        assertEquals(12_000_000, LifeOSBackupPolicy.byteLimit("LifeOS_meal_photos_20261206_part_1_of_2.json"))
        assertEquals(12_000_000, LifeOSBackupPolicy.byteLimit("LifeOS_meal_photos_20261206_part_5000_of_5000.json"))
        for (name in listOf("LifeOS_meal_photos_20261206_part_0_of_2.json", "LifeOS_meal_photos_20261206_part_3_of_2.json", "LifeOS_meal_photos_20261206_part_1_of_5001.json", "../LifeOS_meal_photos_20261206_part_1_of_2.json", "LifeOS_meal_photos_20261206_part_1_of_2.zip")) {
            assertNull(LifeOSBackupPolicy.byteLimit(name))
        }
    }
}
