/* One bounded JSON request on stdin. No socket, persisted inputs or error echoes. */
'use strict';
const {review}=require('../app/review');
function fail(code){
  process.exitCode=1;
  process.stdout.write(JSON.stringify({error:code})+'\n');
}
async function main(){
  const parts=[];
  let size=0;
  for await(const chunk of process.stdin){
    size+=chunk.length;
    if(size>16384)return fail('request_too_large');
    parts.push(chunk);
  }
  let request;
  try{request=JSON.parse(Buffer.concat(parts).toString('utf8'));}
  catch{return fail('invalid_json');}
  require('../data/series');
  let result;
  try{result=review(globalThis.LAKSHYA_DATA,request);}
  catch{return fail('invalid_request');}
  process.stdout.write(JSON.stringify(result)+'\n');
}
main().catch(()=>fail('service_unavailable'));
