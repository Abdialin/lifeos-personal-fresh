plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val signingFile = providers.environmentVariable("LIFEOS_SIGNING_STORE_FILE").orNull
val signingPassword = providers.environmentVariable("LIFEOS_SIGNING_STORE_PASSWORD").orNull
val signingAlias = providers.environmentVariable("LIFEOS_SIGNING_KEY_ALIAS").orNull
val signingKeyPassword = providers.environmentVariable("LIFEOS_SIGNING_KEY_PASSWORD").orNull
val stableSigningReady = listOf(signingFile, signingPassword, signingAlias, signingKeyPassword)
    .all { !it.isNullOrBlank() }

// The default continues to target the established Preview. The alternate is
// explicitly selected at build time and is limited to the separate synthetic
// service; it cannot be chosen by a web page or external intent.
val lifeOsPreviewTarget = providers.gradleProperty("lifeosPreviewTarget").getOrElse("original")
val lifeOsTrustedOrigin = when (lifeOsPreviewTarget) {
    "original" -> "https://lifeos-today-aplus-preview.onrender.com"
    "synthetic" -> "https://lifeos-personal-v1-synthetic-verified.onrender.com"
    else -> error("Unsupported LifeOS Preview target")
}

android {
    buildFeatures { buildConfig = true }
    namespace = "com.lifeos.companion"
    compileSdk = 35

    defaultConfig {
        // Distinct from the installed com.lifeos.companion APK:
        // users can install this beta without uninstalling or clearing its data.
        applicationId = "com.lifeos.companion.beta"
        buildConfigField("String", "LIFEOS_ORIGIN", "\"$lifeOsTrustedOrigin\"")
        minSdk = 26
        targetSdk = 35
        versionCode = 14
        versionName = "0.14-v248-today-aplus"
    }

    signingConfigs {
        if (stableSigningReady) {
            create("privateBeta") {
                storeFile = file(signingFile!!)
                storePassword = signingPassword
                keyAlias = signingAlias
                keyPassword = signingKeyPassword
                enableV1Signing = true
                enableV2Signing = true
            }
        }
    }

    buildTypes {
        getByName("debug") {
            // Disposable CI debug signature; not upgrade-safe across runners.
            // Use a stable signed release for subsequent persistent beta updates.
            applicationIdSuffix = ".preview"
            versionNameSuffix = "-preview"
        }
        getByName("release") {
            isMinifyEnabled = false
            if (stableSigningReady) {
                signingConfig = signingConfigs.getByName("privateBeta")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
