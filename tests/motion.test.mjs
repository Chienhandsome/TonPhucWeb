// Công tắc hiệu ứng trong admin (25/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
function load(path){const exports={};const source=ts.transpileModule(readFileSync(new URL(`../lib/${path}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInNewContext(source,{exports,URL,Date},{timeout:1000});return exports;}
const motion=load('motion'),config=load('cms/config');

test('chưa lưu gì hoặc bản ghi slider cũ thì dùng mặc định, hai hiệu ứng gây chú ý tắt',()=>{
  for(const data of [undefined,{},{delay:6,autoplay:false}])assert.equal(motion.motionValue(data),'on reveal cards panels mascot');
});
test('công tắc tổng tắt thì mọi hiệu ứng tắt dù công tắc riêng đang bật',()=>{
  const data={motion:false,motion_reveal:true,motion_call:true};
  assert.equal(motion.motionValue(data),'off');assert.equal(motion.motionEnabled(data),false);
});
test('từng công tắc chỉ đổi đúng hiệu ứng của nó',()=>{
  assert.equal(motion.motionValue({motion_cards:false}),'on reveal panels mascot');
  assert.equal(motion.motionValue({motion_banner_zoom:true,motion_call:true}),'on reveal cards panels mascot banner_zoom call');
});
test('form admin có đủ ô cho mọi hiệu ứng',()=>{
  const keys=config.modules.find(m=>m.kind==='slider_settings').fields.map(f=>f.key);
  for(const key of [...Object.keys(motion.motionDefaults),'autoplay','delay'])assert.ok(keys.includes(key),key);
});
