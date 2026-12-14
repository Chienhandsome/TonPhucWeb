import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
import {serializeJsonLd} from '../lib/json-ld.mjs';
import {createRequire} from 'node:module';
function load(name){const exports={};const source=ts.transpileModule(readFileSync(new URL(`../lib/cms/${name}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;vm.runInNewContext(source,{exports,Set,Array,JSON,URL,require:createRequire(import.meta.url)},{timeout:1000});return exports;}
const config=load('config'),validation=load('validation');
test('CSV round-trip preserves Vietnamese, quotes, newlines, data and formula-like titles safely',()=>{const transfer=load('transfer');const source=[{title:'=Điện lạnh "QA"\nxuất dữ liệu',slug:'qa',kind:'product',status:'draft',version:4,data:{excerpt:'Dòng 1\nDòng 2',price:null,blocks:[{type:'paragraph',text:'Đủ dấu: Ấn Độ'}]}}];const csv=transfer.csvRecords(source);assert.ok(csv.includes("'=Điện"));assert.equal(JSON.stringify(transfer.parseCsvRecords(csv)),JSON.stringify(source));});
test('product publishing needs primary category/image but not second level, stock or price',()=>{
 assert.equal(config.publicationErrors({title:'QA product',slug:'qa-product',kind:'product',data:{category_id:'qa-category',image:'/qa.jpg'}}).length,0);
 const errors=config.publicationErrors({title:'QA',slug:'qa',kind:'product',data:{}});assert.equal(errors.length,2);
});
test('article publishing does not require category',()=>{assert.equal(config.publicationErrors({title:'QA',slug:'qa',kind:'article',data:{image:'/qa.jpg'}}).length,0);});
test('Vietnamese search and slugs normalize accents and đ',()=>{assert.equal(config.slugify('Điện Lạnh Tôn Phúc'),'dien-lanh-ton-phuc');assert.equal(config.normalize('ỐNG ĐỒNG'),'ong dong');});
test('custom schemas override matching generated graph types only',()=>{
 const value=validation.preferredSchema(JSON.stringify({'@context':'https://schema.org','@graph':[{'@type':['Product','Thing'],name:'QA'}]}),[{'@type':'Product'},{'@type':'BreadcrumbList'}]);
 assert.equal(value.length,2);assert.equal(value[0]['@type'],'BreadcrumbList');
});
test('stored schema cannot terminate the script element',()=>{const text=serializeJsonLd(validation.preferredSchema('{"@type":"Product","name":"</script><script>alert(1)</script>"}',[]));assert.equal(text.includes('</script>'),false);assert.ok(text.includes('\\u003c'));});
test('public links reject script URLs, protocol-relative URLs and nonstrings',()=>{for(const url of ['javascript:alert(1)','data:text/html,<script>', '//evil.test',{},null])assert.equal(validation.safeUrl(url),'');for(const url of ['/san-pham','https://example.com','tel:0903863797'])assert.equal(validation.safeUrl(url),url);});
test('admin definitions cover all required modules and preserve Vietnamese-first SEO fields',()=>{for(const kind of ['product','product_category','article','article_category','tag','company','page','slider','slider_settings','system_image','social','seo','redirect'])assert.ok(config.modules.some(m=>m.kind===kind));for(const field of ['seo_title','seo_keywords','seo_description','schema_json'])assert.ok(config.seoFields.some(f=>f.key===field));});
test('schema JSON must be blank, an object or an array',()=>{
 for(const value of [undefined,null,'','  \n','{}','[]',' {"@type":"Organization"} ','[{"@type":"Organization"}]'])assert.equal(validation.schemaJsonError(value),'');
 for(const value of ['{','abc',"{'a':1}",'{"a":1,}'])assert.match(validation.schemaJsonError(value),/cú pháp/);
 for(const value of ['1','"text"','true','null',{},5])assert.match(validation.schemaJsonError(value),/đối tượng/);
});
test('map embed link accepts only the Google Maps embed address',()=>{
 for(const value of [undefined,null,'','   ','https://www.google.com/maps/embed?pb=!1m18!2sVi','https://www.google.com/maps/embed/v1/place?q=a',' https://www.google.com/maps/embed?pb=1 '])assert.equal(validation.mapEmbedUrlError(value),'',String(value));
 for(const value of ['http://www.google.com/maps/embed?pb=1','https://google.com/maps/embed','https://www.google.com.evil.test/maps/embed','https://www.google.com/maps/embedded','https://www.google.com/maps/embed/../place','https://www.google.com/maps/place/a','https://maps.app.goo.gl/abc','javascript:alert(1)','abc',{}])assert.match(validation.mapEmbedUrlError(value),/bắt đầu bằng/,String(value));
 assert.match(validation.mapEmbedUrlError('<iframe src="https://www.google.com/maps/embed?pb=1" width="600"></iframe>'),/trong src/);
});
test('company fields and real image sizes are defined without renaming old keys',()=>{
 const company=config.modules.find(m=>m.kind==='company'),keys=company.fields.map(f=>f.key);
 for(const key of ['name','tax_code','address','phone','phoneDisplay','zalo_number','landline','email','website','opening_hours','favicon','name_en','address_en','mobile','map_embed_url','schema_json'])assert.ok(keys.includes(key),key);
 assert.equal(new Set(keys).size,keys.length);assert.ok(!company.seo);
 const slot=Object.fromEntries(config.systemSlots);
 assert.equal(slot.seal,'Con dấu — PNG 215×215');assert.equal(slot['banner-background'],'Nền banner — 1366×158');
 assert.equal(config.modules.find(m=>m.kind==='slider').fields.find(f=>f.key==='image').label,'Ảnh slider — gợi ý 1366×453');
});
const listing=load('list');
const row=(id,sort_order,updated_at,extra={})=>({id,title:id,updated_at,data:{sort_order,...extra}});
const ids=rows=>rows.map(r=>r.id).join();
test('admin list sorts by sort_order then newest update, keeping the category tree',()=>{
 const rows=[row('old',undefined,'2026-01-01T00:00:00+00:00'),row('two','2','2026-05-01T00:00:00+00:00'),row('new',0,'2026-03-01T00:00:00+00:00'),row('empty',null,'2026-02-01T00:00:00+00:00'),row('one',1,'2026-01-01T00:00:00+00:00')];
 assert.equal(ids(listing.sortByOrder(rows)),'new,empty,old,one,two');assert.equal(ids(rows),'old,two,new,empty,one');
 const tree=[row('b',2,'2026-01-01'),row('a2',5,'2026-01-01',{parent_id:'a'}),row('a',1,'2026-01-01'),row('a1',3,'2026-01-01',{parent_id:'a'}),row('orphan',0,'2026-01-01',{parent_id:'gone'})];
 assert.equal(ids(listing.categoryTree(tree)),'orphan,a,a1,a2,b');
});
test('sort order input accepts whole numbers or blank only',()=>{
 for(const [text,value] of [['',null],['   ',null],['0',0],[' 12 ',12]])assert.equal(listing.parseSortOrder(text).value,value);
 for(const text of ['-1','1.5','1,5','1e3','abc','12a','9007199254740993'])assert.equal(listing.parseSortOrder(text),null);
});
test('batch runs sequentially, skips unchanged items and continues after a failure',async()=>{
 const items=['a','b','c','d'].map(title=>({title})),log=[];
 const result=await listing.runBatch(items,async r=>{log.push('start '+r.title);await Promise.resolve();if(r.title==='b')throw {message:'Nội dung đã thay đổi'};log.push('end '+r.title);},r=>r.title==='c');
 assert.equal(log.join(),'start a,end a,start b,start d,end d');
 assert.equal(result.done.map(r=>r.title).join(),'a,d');assert.equal(result.skipped.map(r=>r.title).join(),'c');
 assert.equal(result.failed[0].item,items[1]);assert.equal(result.failed[0].reason,'Nội dung đã thay đổi');
 const text=listing.batchReport('Đã ẩn',result);for(const part of ['Đã ẩn: 2 mục','“a”, “d”','Không đổi: 1 mục','“b”: Nội dung đã thay đổi'])assert.ok(text.includes(part),part);
});
test('homepage heading fields are SEO-only, homepage-only and blank values render nothing',()=>{
 const fields=config.modules.find(m=>m.kind==='seo').fields;
 assert.equal(fields.filter(f=>f.homeOnly).map(f=>f.key).join(),'image_alt,h1,h2,h3');
 assert.ok(config.modules.filter(m=>m.kind!=='seo').every(m=>m.fields.every(f=>!f.homeOnly)));
 assert.equal(JSON.stringify(config.homeHeadings({h1:'  Gas lạnh ',h2:'   ',h3:5})),'{"h1":"Gas lạnh","h2":"","h3":""}');
 assert.equal(JSON.stringify(config.homeHeadings(undefined)),'{"h1":"","h2":"","h3":""}');
});
