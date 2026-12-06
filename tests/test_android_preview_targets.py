"""Static guard for Android target preparation; no APK or personal data."""
import re
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

root = Path(__file__).resolve().parents[1]
gradle = (root / "android-companion/app/build.gradle.kts").read_text()
activity = (root / "android-companion/app/src/main/java/com/lifeos/companion/MainActivity.kt").read_text()
manifest = ET.parse(root / "android-companion/app/src/main/AndroidManifest.xml").getroot()

class AndroidTargetTest(unittest.TestCase):
    def test_only_reviewed_build_targets(self):
        self.assertIn('getOrElse("original")', gradle)
        self.assertIn('"original" -> "https://lifeos-today-aplus-preview.onrender.com"', gradle)
        self.assertIn('"synthetic" -> "https://lifeos-personal-v1-synthetic-verified.onrender.com"', gradle)
        self.assertIn('else -> error("Unsupported LifeOS Preview target")', gradle)
        self.assertIn('buildConfigField("String", "LIFEOS_ORIGIN"', gradle)
        self.assertNotIn('lifeos-today-aplus-preview.onrender.com', activity)
        self.assertIn('private val lifeOsOrigin = BuildConfig.LIFEOS_ORIGIN', activity)

    def test_identity_signing_and_bridge_constraints_remain(self):
        self.assertIn('applicationId = "com.lifeos.companion.beta"', gradle)
        self.assertRegex(gradle, r'if \(lifeOsPreviewTarget == "synthetic"\) \{\s*applicationId = "com\.lifeos\.companion\.beta\.synthetic"')
        self.assertIn('applicationIdSuffix = ".preview"', gradle)
        self.assertIn('LifeOS Synthetic Preview', gradle)
        self.assertNotIn('{http://schemas.android.com/apk/res/android}sharedUserId', manifest.attrib)
        app = manifest.find('application')
        self.assertEqual(app.attrib['{http://schemas.android.com/apk/res/android}label'], '@string/lifeos_app_name')
        for key in ("LIFEOS_SIGNING_STORE_FILE", "LIFEOS_SIGNING_STORE_PASSWORD", "LIFEOS_SIGNING_KEY_ALIAS", "LIFEOS_SIGNING_KEY_PASSWORD"):
            self.assertIn(key, gradle)
        self.assertIn('parsed.scheme == "https"', activity)
        self.assertIn('parsed.host == lifeOsHost', activity)
        self.assertIn('parsed.port == -1', activity)
        self.assertIn('host != lifeOsHost || !trustedPage(view.url)', activity)
        self.assertIn('if (trustedPage(url.toString())) return false', activity)
        self.assertIn('setOf(lifeOsOrigin)', activity)
        self.assertIn('!isMainFrame || origin.toString().trimEnd', activity)
        self.assertIn('web.settings.allowFileAccess = false', activity)
        self.assertNotRegex(activity, r'\.addJavascriptInterface\s*\(')

if __name__ == "__main__":
    unittest.main()
