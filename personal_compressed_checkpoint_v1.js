/* Experimental format-3 checkpoint codec. Loaded only by the isolated experiment.
 * Encodes an existing verified format-2 record; it does not read or write storage. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.LifeOSCompressedCheckpointV1=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const MAX_UNCOMPRESSED=20000000,MAX_BASE64=8000000,ENCODING='gzip-json-base64-v1';
 function exactKeys(value,keys){return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(value,key))}
 function valid(record){
  // Unknown checkpoint or journal headers cannot be retained by subsequent
  // format-2 saves. Refuse conversion rather than silently discarding them.
  return exactKeys(record,['format','workspace','journalCompact','meta','committedAt'])&&record.format===2&&record.workspace?.version===1&&Array.isArray(record.workspace.sessions)&&Array.isArray(record.workspace.events)&&Array.isArray(record.journalCompact)&&record.journalCompact.every(item=>exactKeys(item,['id','createdAt','delta'])&&typeof item.id==='string'&&!!item.id&&Number.isFinite(item.createdAt))&&exactKeys(record.meta,['revision','dirty'])&&(record.meta.revision===null||Number.isInteger(record.meta.revision))&&typeof record.meta.dirty==='boolean'&&Number.isSafeInteger(record.committedAt)&&record.committedAt>=0;
 }
 function base64(bytes){let text='';for(let i=0;i<bytes.length;i+=0x8000)text+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(text)}
 function unbase64(value){
  if(typeof value!=='string'||value.length>MAX_BASE64||value.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))throw Error('Invalid compressed checkpoint encoding');
  const text=atob(value),bytes=new Uint8Array(text.length);for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);return bytes;
 }
 function unpack(envelope,codec){
  if(!exactKeys(envelope,['format','encoding','committedAt','uncompressedBytes','payload'])||envelope.format!==3||envelope.encoding!==ENCODING||!Number.isSafeInteger(envelope.committedAt)||envelope.committedAt<0||!Number.isSafeInteger(envelope.uncompressedBytes)||envelope.uncompressedBytes<1||envelope.uncompressedBytes>MAX_UNCOMPRESSED||!codec?.Inflate)throw Error('Unsupported compressed checkpoint');
  const bytes=unbase64(envelope.payload),inflater=new codec.Inflate({chunkSize:65536}),parts=[];let total=0;
  inflater.onData=part=>{total+=part.length;if(total>envelope.uncompressedBytes||total>MAX_UNCOMPRESSED)throw Error('Decompressed checkpoint exceeds declared size');parts.push(part.slice())};
  inflater.push(bytes,true);
  if(inflater.err||!inflater.ended||inflater.strm.avail_in!==0||total!==envelope.uncompressedBytes)throw Error('Compressed checkpoint failed integrity verification');
  const decoded=new Uint8Array(total);let at=0;for(const part of parts){decoded.set(part,at);at+=part.length}
  const record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
  if(!valid(record)||record.committedAt!==envelope.committedAt)throw Error('Decoded checkpoint is unsupported');
  return record;
 }
 function pack(record,codec){
  if(!valid(record)||!codec?.gzip||!codec?.Inflate)throw Error('Unsupported checkpoint');
  const source=JSON.stringify(record),bytes=new TextEncoder().encode(source);
  if(bytes.length>MAX_UNCOMPRESSED)throw Error('Checkpoint exceeds supported size');
  const payload=base64(codec.gzip(bytes,{level:1}));
  if(payload.length>MAX_BASE64)throw Error('Compressed checkpoint exceeds supported size');
  const envelope={format:3,encoding:ENCODING,committedAt:record.committedAt,uncompressedBytes:bytes.length,payload};
  if(JSON.stringify(unpack(envelope,codec))!==source)throw Error('Compressed checkpoint failed lossless verification');
  return envelope;
 }
 return Object.freeze({pack,unpack,MAX_UNCOMPRESSED,MAX_BASE64});
});
