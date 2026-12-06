'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true}),page=await browser.newPage();try{
 await page.setContent('<details id="recoveryTools" open></details>');await page.addScriptTag({path:'personal_meal_photo_v9.js'});await page.locator('#lifeosPhotoRecovery > summary').click();
 await page.evaluate(()=>{window.LifeOSNative={postMessage(){}}});await page.locator('#lifeosPhotoExport').click();assert(await page.locator('#lifeosPhotoExport').isDisabled());assert.match(await page.locator('#lifeosPhotoStatus').innerText(),/not yet available/);
 await page.evaluate(()=>{window.LifeOSNativeBackupV234=true;window.LifeOSNativePhotoBackupV1=true;window.LifeOSV234BackupBridge={save(){}};window.dispatchEvent(new Event('lifeos-native-ready'))});
 assert(await page.locator('#lifeosPhotoExport').isEnabled(),'Late native capability must re-enable the export control');assert.match(await page.locator('#lifeosPhotoStatus').innerText(),/backup is ready/);console.log('PASS: late native capability enables photo export without a reload; no device tested');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
