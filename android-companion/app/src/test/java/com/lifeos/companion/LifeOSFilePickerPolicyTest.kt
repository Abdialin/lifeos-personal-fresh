package com.lifeos.companion

import org.junit.Assert.assertEquals
import org.junit.Test

class LifeOSFilePickerPolicyTest {
    @Test fun preservesJsonRecoveryAndFallback() {
        assertEquals("application/json", LifeOSFilePickerPolicy.mimeType(null))
        assertEquals("application/json", LifeOSFilePickerPolicy.mimeType(emptyArray()))
        assertEquals("application/json", LifeOSFilePickerPolicy.mimeType(arrayOf(".json,application/json")))
        assertEquals("application/json", LifeOSFilePickerPolicy.mimeType(arrayOf("text/plain", "image/", "imageevil/png")))
    }

    @Test fun recognizesOnlyExplicitImageRequests() {
        assertEquals("image/*", LifeOSFilePickerPolicy.mimeType(arrayOf("image/*")))
        assertEquals("image/*", LifeOSFilePickerPolicy.mimeType(arrayOf(" IMAGE/JPEG ")))
        assertEquals("image/*", LifeOSFilePickerPolicy.mimeType(arrayOf(".jpg,.png")))
        assertEquals("image/*", LifeOSFilePickerPolicy.mimeType(arrayOf("image/heic")))
        assertEquals("image/*", LifeOSFilePickerPolicy.mimeType(arrayOf("application/json", "image/webp")))
    }
}
