/* Experimental, unmounted prototype. Never enabled for real app data.
 * A production integration would need separate migration, backup, compatibility,
 * concurrent-tab, sync, Android and rollback verification. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LifeOSLargeCheckpointPrototype=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const MAX_UNCOMPRESSED=20000000,MAX_BASE64=8000000,ENCODING='gzip-json-base64-v1';
 function valid(record){
  return !!record&&[1,2].includes(record.format)&&record.workspace&&record.workspace.version===1&&Array.isArray(record.workspace.sessions)&&Array.isArray(record.workspace.events)&&record.meta&&typeof record.meta==='object'&&(record.format===1?Array.isArray(record.journal):Array.isArray(record.journalCompact));
 }
 function base64(bytes){let text='';for(let i=0;i<bytes.length;i+=0x8000)text+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(text)}
 function unbase64(value){
  if(typeof value!=='string'||value.length>MAX_BASE64||value.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))throw Error('Invalid compressed checkpoint encoding');
  const text=atob(value),bytes=new Uint8Array(text.length);for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);return bytes;
 }
 function pack(record,codec){
  if(!valid(record)||!codec?.gzip)throw Error('Unsupported checkpoint');
  const bytes=new TextEncoder().encode(JSON.stringify(record));
  if(bytes.length>MAX_UNCOMPRESSED)throw Error('Checkpoint exceeds prototype size limit');
  const payload=base64(codec.gzip(bytes,{level:6}));
  if(payload.length>MAX_BASE64)throw Error('Compressed checkpoint exceeds prototype size limit');
  return {format:3,encoding:ENCODING,uncompressedBytes:bytes.length,payload};
 }
 function unpack(envelope,codec){
  if(!envelope||envelope.format!==3||envelope.encoding!==ENCODING||!Number.isSafeInteger(envelope.uncompressedBytes)||envelope.uncompressedBytes<1||envelope.uncompressedBytes>MAX_UNCOMPRESSED||!codec?.Inflate)throw Error('Unsupported compressed checkpoint');
  const bytes=unbase64(envelope.payload),inflater=new codec.Inflate({chunkSize:65536}),parts=[];let total=0;
  inflater.onData=part=>{total+=part.length;if(total>envelope.uncompressedBytes||total>MAX_UNCOMPRESSED)throw Error('Decompressed checkpoint exceeds declared size');parts.push(part.slice())};
  inflater.push(bytes,true);
  if(inflater.err||!inflater.ended||total!==envelope.uncompressedBytes)throw Error('Compressed checkpoint failed integrity verification');
  const decoded=new Uint8Array(total);let at=0;for(const part of parts){decoded.set(part,at);at+=part.length}
  const record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
  if(!valid(record))throw Error('Decoded checkpoint is unsupported');
  return record;
 }
 return Object.freeze({pack,unpack,MAX_UNCOMPRESSED});
});
