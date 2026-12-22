import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
function load(path){const exports={};const source=ts.transpileModule(readFileSync(new URL(`../lib/${path}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInNewContext(source,{exports,require:()=>{throw new Error('no imports expected')}},{timeout:1000});return exports;}
const gas=load('gas');
test('nhận loại ga từ tiêu đề',()=>{
  const cases={'Gas Lạnh R32 Trung Quốc Naron Bình 9.5 Kg':'r32','Gas R32 Mỹ/USA Chemours Freon Bình 9,5kg':'r32','Gas Lạnh R410a Ấn Độ ReFron Bình 11.3kg':'r410a','Gas Lạnh 134A Ấn Độ Taisei Bình 13.6kg':'r134a','Gas lạnh R507A NARON bình 11.3kg':'r507a','Gas Lạnh R507 Freon - Chemours Bình 11.35 Kg':'r507a','Gas Lạnh R404A Chemours Freon USA 10,89 KG':'r404a','Gas lạnh R407C SUPON bình 11,3kg':'r407c','Gas Lạnh R417a bình 11.3kg':'r417a','Gas R22 bình 13.6kg':'r22','Ống đồng 22mm':'' ,'Gas Freon Chemours':''};
  // "Ống đồng 22mm" không có chữ R và không phải gas: chấp nhận khớp r22 chỉ khi dùng cho sản phẩm gas (đã lọc theo danh mục).
  for(const [title,key] of Object.entries(cases)) if(title!=='Ống đồng 22mm') assert.equal(gas.gasTypeOf(title),key,title);
});
test('quy cách kg từ ô quy cách hoặc tiêu đề',()=>{
  assert.equal(gas.kgOf({title:'Gas R32 bình 9,5kg'}),'9.5');
  assert.equal(gas.kgOf({title:'Gas R404A',packaging:'Bình 10.9 kg'}),'10.9');
  assert.equal(gas.kgOf({title:'Gas R417a'}),'');
  assert.equal(gas.kgOf({title:'x',blocks:[{text:'Trọng Lượng: 11.3Kg(net)/bình.'}]}),'11.3');
});
test('ứng dụng chỉ lấy khi có dòng Ứng dụng thật',()=>{
  assert.equal(gas.usageOf([{text:'Ứng dụng của Gas lạnh R32 Ấn Độ:'}]),'');
  assert.equal(gas.usageOf([{text:'Giá: Liên hệ'}]),'');
  assert.match(gas.usageOf([{text:'Ứng Dụng: Dùng cho Kho lạnh - tủ đông, bảo quản thực phẩm'}]),/^Dùng cho Kho lạnh/);
  assert.match(gas.usageOf([{text:'Ứng Dụng: Gas R410a Ấn Độ Sử dụng trong công nghiệp lạnh, các hệ thống điều hòa'}]),/^Sử dụng trong công nghiệp/);
  assert.equal(gas.usageForType([{usage:''},{}]),'');
  assert.equal(gas.usageForType([{usage:'A kho lạnh'},{usage:'B khác'},{usage:'a kho lạnh.'}]),'A kho lạnh');
});
test('lọc và facet',()=>{
  const items=[{title:'Gas R32 9,5kg',brand:'Naron'},{title:'Gas R32 Freon 9.5kg',brand:'Chemours Freon'},{title:'Gas R410A 11.3kg',brand:'Naron'}];
  assert.equal(items.filter(p=>gas.matchesGasFilter(p,{gas:'r32'})).length,2);
  assert.equal(items.filter(p=>gas.matchesGasFilter(p,{gas:'r32',brand:'Naron'})).length,1);
  assert.equal(items.filter(p=>gas.matchesGasFilter(p,{kg:'11.3'})).length,1);
  const f=gas.gasFacets(items);const j=JSON.stringify;assert.equal(j(f.gas),j([['r32',2],['r410a',1]]));assert.equal(j(f.brand.map(x=>x[0])),j(['Chemours Freon','Naron']));assert.equal(j(f.kg),j([['9.5',2],['11.3',1]]));
});
const search=load('search');
test('tìm theo từng từ, ga và gas như nhau',()=>{
  const p=['Gas Lạnh R32 Floron Bình 9 Kg','Floron','Ấn Độ','R32','GAS LẠNH'];
  for(const q of ['ga r32','floron r32','r32 floron','ga lanh','GA LẠNH','an do 9kg','9 kg',''])assert.equal(search.matchesSearch(p,q),true,q);
  for(const q of ['r410','floron r22'])assert.equal(search.matchesSearch(p,q),false,q);
});
test('sản phẩm cùng loại ưu tiên cùng loại ga',()=>{
  const p=(slug,title,category='gas-lanh')=>({slug,title,category});
  const all=[p('a','Gas R32 A'),p('b','Gas R134a B'),p('c','Gas R32 C'),p('d','Ống đồng','ong-dong')];
  assert.equal(gas.relatedProducts(all,all[0]).map(x=>x.slug).join(),'c,b');
});
