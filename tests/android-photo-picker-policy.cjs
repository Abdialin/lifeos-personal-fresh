'use strict';
// Native source guard only; actual MIME decisions are tested in Kotlin/JUnit.
const assert=require('node:assert/strict'),fs=require('node:fs');
const native=fs.readFileSync('android-companion/app/src/main/java/com/lifeos/companion/MainActivity.kt','utf8');
const picker=native.slice(native.indexOf('override fun onShowFileChooser('),native.indexOf('if (WebViewFeature.isFeatureSupported'));
assert(picker.includes('!trustedPage(view.url)'),'Only the trusted LifeOS page may open a picker');
assert(picker.includes('pendingImportPicker != null'),'Only one picker request may be pending');
assert(picker.includes('Intent.ACTION_OPEN_DOCUMENT')&&picker.includes('Intent.CATEGORY_OPENABLE'));
assert(picker.includes('LifeOSFilePickerPolicy.mimeType(fileChooserParams.acceptTypes)'));
assert(picker.includes('Intent.FLAG_GRANT_READ_URI_PERMISSION'));
assert(native.includes('chosen != null && chosen.scheme == "content"'),'Only content URIs are passed to WebView');
assert(!picker.includes('ACTION_IMAGE_CAPTURE'),'Camera capture remains unclaimed and requires separate device verification');
console.log('PASS: Android picker retains trusted-page, single-request, SAF and content-URI guards; device behavior not tested');
