'use strict';
const assert=require('node:assert/strict');
const calls=[];global.LifeOSNativePhotoBackupV1=true;global.LifeOSNative={postMessage(raw){const message=JSON.parse(raw);calls.push({filename:message.filename,length:message.contents.length});setImmediate(()=>global.LifeOSV234BackupBridge.ack(message.requestId,true))}};
require('../personal_native_backup_v234.js');
(async()=>{
 const bridge=global.LifeOSV234BackupBridge;
 assert.equal(await bridge.save('LifeOS_v234_android_local_before_adoption.json','{}'),true);
 assert.equal(await bridge.save('LifeOS_meal_photos_20261206_part_1_of_2.json','{}'),true);
 for(const name of ['../LifeOS_meal_photos_20261206_part_1_of_2.json','LifeOS_meal_photos_20261206_part_3_of_2.json','LifeOS_meal_photos_20261206_part_1_of_5001.json','LifeOS_meal_photos_20261206_part_1_of_2.zip'])await assert.rejects(bridge.save(name,'{}'),/Invalid backup filename/);
 const count=calls.length;global.LifeOSNativePhotoBackupV1=false;await assert.rejects(bridge.save('LifeOS_meal_photos_20261206_part_1_of_1.json','{}'),/not available/);global.LifeOSNativePhotoBackupV1=true;
 await assert.rejects(bridge.save('LifeOS_v234_android_local_before_adoption.json','x'.repeat(10_000_001)),/10 MB/);
 await assert.rejects(bridge.save('LifeOS_meal_photos_20261206_part_1_of_1.json','x'.repeat(12_000_001)),/export limit/);
 await assert.rejects(bridge.save('LifeOS_meal_photos_20261206_part_1_of_1.json','å'.repeat(6_000_001)),/export limit/,'UTF-8 bytes must be bounded');
 await assert.rejects(bridge.save('LifeOS_meal_photos_20261206_part_1_of_1.json','"'.repeat(6_300_000)),/message limit/,'Escaped outer messages must be bounded');
 assert.equal(calls.length,count,'Rejected requests never reach native code');
 console.log('PASS: native backup bridge retains workspace limits and rejects unavailable, invalid, oversized and escaped photo requests');
})().catch(error=>{console.error(error);process.exitCode=1});
