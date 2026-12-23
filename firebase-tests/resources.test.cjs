const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const parse=path=>Object.fromEntries([...fs.readFileSync(path,'utf8').matchAll(/<string name="([^"]+)">([\s\S]*?)<\/string>/g)].map(m=>[m[1],m[2]]));
const en=parse('../app/src/main/res/values/strings.xml');
const es=parse('../app/src/main/res/values-es/strings.xml');
test('every English screen and error string has a Spanish translation',()=>{
 assert.ok(Object.keys(en).length>100);
 assert.deepEqual(Object.keys(es).sort(),Object.keys(en).sort());
 for(const key of Object.keys(en)) assert.ok(es[key].trim(),key);
});
test('translated resource format arguments match the default English resources',()=>{
 for(const key of Object.keys(en)) assert.deepEqual(es[key].match(/%\d+\$[sd]/g)||[],en[key].match(/%\d+\$[sd]/g)||[],key);
});
