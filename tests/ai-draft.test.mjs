import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
function load(path,modules={}){const exports={};const source=ts.transpileModule(readFileSync(new URL(`../lib/${path}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;vm.runInNewContext(source,{exports,require:name=>{assert.ok(name in modules,name);return modules[name];}},{timeout:1000});return exports;}
const config=load('cms/config'),form=load('ai/draft-form',{'@/lib/cms/config':config}),ai=load('ai/draft',{'server-only':{},'@google/genai':{},'./draft-form':form});
const taxonomy={categories:[{id:'c1',title:'Kiến thức ngành lạnh'}],tags:[{id:'t1',title:'Gas R32'},{id:'t2',title:'Ống đồng'}]};
const excerpt='Bài viết giới thiệu cách chọn gas lạnh cho máy điều hòa theo thông tin ghi trên tem máy.';
const output=extra=>JSON.stringify({title:'Cách chọn gas lạnh',excerpt,blocks:[{type:'paragraph',text:'Xem tem máy để chọn đúng loại gas.'}],...extra});
const parse=(extra,terms=taxonomy)=>JSON.parse(JSON.stringify(ai.parseDraft(output(extra),terms)));
test('category and tags keep only existing names, without duplicates',()=>{
 const d=parse({category:'  kiến THỨC   ngành lạnh ',tags:['gas r32','Tag bịa',5,'Gas R32','Ong dong','Ống đồng'.normalize('NFD')]});
 assert.deepEqual(d.category,{id:'c1',name:'Kiến thức ngành lạnh'});assert.deepEqual(d.tags.map(t=>t.id),['t1','t2']);
 const none=parse({category:'Chuyên mục bịa',tags:'Gas R32'});assert.equal(none.category,null);assert.deepEqual(none.tags,[]);
});
test('empty lists suggest nothing',()=>{const d=parse({category:'Kiến thức ngành lạnh',tags:['Gas R32']},{categories:[],tags:[]});assert.equal(d.category,null);assert.deepEqual(d.tags,[]);});
test('SEO description is cut at word boundaries, falls back to the excerpt and is never padded',()=>{
 const long='Gas lạnh cho máy điều hòa '.repeat(12).trim(),cut=parse({seo_description:long}).seo_description;
 assert.ok(cut.length>=68&&cut.length<=170);assert.ok(long.startsWith(cut+' '));
 assert.equal(parse({seo_description:'Mô tả quá ngắn.'}).seo_description,excerpt);
 assert.equal(form.seoDescription('Mô tả ngắn.','Cũng ngắn.'),'Mô tả ngắn.');
 assert.equal(form.seoDescription('a'.repeat(68),excerpt),'a'.repeat(68));
 assert.equal(form.seoDescription('a'.repeat(170),excerpt),'a'.repeat(170));
 assert.equal(form.seoDescription('',long).length<=170,true);
});
test('missing or invalid SEO fields do not destroy a valid draft',()=>{
 const d=parse({seo_title:7,seo_keywords:null});
 assert.equal(d.title,'Cách chọn gas lạnh');assert.equal(d.seo_title,'');assert.equal(d.seo_keywords,'');assert.equal(d.seo_description,excerpt);assert.equal(d.category,null);
});
test('SEO text is plain, trimmed and accented',()=>{
 const d=parse({seo_title:'**Gas lạnh** [cho máy](https://x.test) '+'điều hòa '.repeat(12),seo_keywords:'gas lanh, ong dong, dieu hoa',seo_description:'Huong dan chon gas lanh cho may dieu hoa theo thong tin ghi tren tem may cua ban.'});
 assert.ok(d.seo_title.startsWith('Gas lạnh cho máy'));assert.ok(d.seo_title.length<=70);assert.equal(d.seo_keywords,'');assert.equal(d.seo_description,excerpt);
 assert.equal(parse({seo_title:'Dầu lạnh Emkarate RL Danfoss Maneurop'}).seo_title,'Dầu lạnh Emkarate RL Danfoss Maneurop');
});
const draft={title:'Tiêu đề mới',excerpt:'Tóm tắt mới',blocks:[{type:'paragraph',text:'Đoạn mới'}],seo_title:'SEO mới',seo_description:'Mô tả mới',seo_keywords:'',category:{id:'c1',name:'A'},tags:[{id:'t1',name:'B'},{id:'t2',name:'C'}]};
const empty={title:'',slug:'',data:{}};
const full={title:'Cũ',slug:'cu',data:{excerpt:'Tóm tắt cũ',blocks:[{type:'paragraph',text:'Đoạn cũ'},{type:'image',src:'/a.jpg'}],seo_title:'SEO cũ',seo_keywords:'từ khóa cũ',category_id:'c0',tag_ids:['t0','t1']}};
const plain=value=>JSON.parse(JSON.stringify(value));
test('fill and append only fill empty SEO and category, and add tags',()=>{
 const filled=plain(form.applyDraft(empty,draft,'fill',true));
 assert.equal(filled.slug,'tieu-de-moi');assert.equal(filled.data.seo_title,'SEO mới');assert.equal(filled.data.category_id,'c1');assert.deepEqual(filled.data.tag_ids,['t1','t2']);assert.ok(!('seo_keywords' in filled.data));
 const appended=plain(form.applyDraft(full,draft,'append',true));
 assert.equal(appended.title,'Cũ');assert.equal(appended.data.seo_title,'SEO cũ');assert.equal(appended.data.seo_description,'Mô tả mới');assert.equal(appended.data.category_id,'c0');assert.deepEqual(appended.data.tag_ids,['t0','t1','t2']);assert.equal(appended.data.blocks.length,3);
});
test('replace overwrites SEO but not with blanks, keeps category and tags',()=>{
 const d=plain(form.applyDraft(full,draft,'replace',false)).data;
 assert.equal(d.seo_title,'SEO mới');assert.equal(d.seo_keywords,'từ khóa cũ');assert.equal(d.category_id,'c0');assert.deepEqual(d.tag_ids,['t0','t1','t2']);
});
test('undo restores every field the draft can change',()=>{
 for(const start of [empty,full]){
  const applied=form.applyDraft(start,draft,'replace',true);
  assert.deepEqual(plain(form.undoDraft(applied,form.snapshotDraft(start))),plain(start));
 }
});
