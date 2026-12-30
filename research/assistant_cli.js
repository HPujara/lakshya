'use strict';
const A=require('../app/fund-assistant');
require('../data/series');
require('../data/funds');
const text=require('node:fs').readFileSync(0,'utf8');
if(Buffer.byteLength(text)>8192)throw Error('Question too long');
const {question,proposal}=JSON.parse(text);
const call=proposal===null?A.parse(question):A.verify(question,proposal);
process.stdout.write(JSON.stringify(A.execute(call,globalThis.LAKSHYA_DATA,globalThis.LAKSHYA_FUNDS)));
