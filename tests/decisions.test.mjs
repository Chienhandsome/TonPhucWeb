// Các quyết định chốt ngày 23/12/2026: ẩn sản phẩm thiếu mô tả, ngày đăng, link nội dung, chuyển hướng, chat dài, email, thống kê.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
function load(path,modules={}){const exports={};const source=ts.transpileModule(readFileSync(new URL(`../lib/${path}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInNewContext(source,{exports,URL,Date,require:name=>{assert.ok(name in modules,name);return modules[name];}},{timeout:1000});return exports;}
const plain=value=>JSON.parse(JSON.stringify(value));
const config=load('cms/config'),links=load('links'),redirects=load('cms/redirects'),chat=load('chat',{'./gas':load('gas')}),mail=load('lead-mail'),stats=load('stats');

test('sản phẩm chỉ hiện khi có mô tả thật',()=>{
  for(const data of [undefined,{},{excerpt:'  '},{blocks:[{type:'paragraph',text:' '}]},{blocks:[{type:'image',src:'/a.jpg'}]},{blocks:[{type:'table',rows:[['','']]}]},{packaging:[{text:'Bình 9 kg'}]}])assert.equal(config.hasDescription(data),false,JSON.stringify(data));
  for(const data of [{excerpt:'Gas R32'},{blocks:[{type:'paragraph',text:'Có'}]},{blocks:[{type:'table',rows:[['','x']]}]},{specs:[{name:'Khối lượng',value:'9 kg'}]},{functions:[{text:'Làm lạnh'}]}])assert.equal(config.hasDescription(data),true,JSON.stringify(data));
});
test('chỉ bài mới tự điền ngày xuất bản lần đầu, theo giờ Việt Nam',()=>{
  const now=Date.parse('2026-12-24T18:30:00Z');const go=(data,record,status='published')=>config.withPublishDate(data,{kind:'article',...record},status,now).published_at;
  assert.equal(go({},{}),'2026-12-25T01:30');
  assert.equal(go({},{status:'draft',created_at:'2026-12-24T00:00:00Z'}),'2026-12-25T01:30');
  assert.equal(go({},{status:'hidden',created_at:'2026-12-18T01:02:31Z'}),undefined,'bài nhập từ web cũ giữ trống');
  assert.equal(go({},{status:'published',created_at:'2026-12-24T00:00:00Z'}),undefined,'sửa bài đang hiện không đổi ngày');
  assert.equal(go({published_at:'2020-01-01T00:00'},{}),'2020-01-01T00:00');
  assert.equal(go({},{},'draft'),undefined);
  assert.equal(config.withPublishDate({},{kind:'product'},'published',now).published_at,undefined);
});
test('link trong nội dung về đường dẫn nội bộ, bỏ link chết và link nguy hiểm',()=>{
  const known=new Set(['/','/gas-lanh']);
  assert.equal(links.resolveHref('https://tonphuc.com/gas-lanh/',known),'/gas-lanh');
  assert.equal(links.resolveHref('https://tonphuc.id.vn/gas-lanh',known),'/gas-lanh');
  assert.equal(links.resolveHref('https://tonphuc.com/khong-con',known),'');
  assert.equal(links.resolveHref('https://tonphuc.com/gas-r22',new Set(['/tag/gas-r22'])),'/tag/gas-r22');
  assert.equal(links.resolveHref('javascript:alert(1)',known),'');
  assert.equal(links.resolveHref('//evil.test/x',known),'https://evil.test/x');
  assert.equal(links.resolveHref('mailto:a@b.vn',known),'mailto:a@b.vn');
  const out=links.linkSegments('Xem gas và gas lạnh nhé',[{text:'gas',href:'/chet'},{text:'gas lạnh',href:'/gas-lanh'}],h=>links.resolveHref(h,known));
  assert.deepEqual(plain(out),[{text:'Xem gas và '},{text:'gas lạnh',href:'/gas-lanh'},{text:' nhé'}]);
  assert.equal(out.map(s=>s.text).join(''),'Xem gas và gas lạnh nhé');
});
test('đổi đường dẫn không tạo chuỗi chuyển hướng',()=>{
  const r=(id,from,to)=>({id,kind:'redirect',title:id,slug:id,data:{from,to}});
  const plan=redirects.redirectChanges('/bai-viet/cu','/bai-viet/moi',[r('a','/xua','/bai-viet/cu'),r('b','/khac','/x')]);
  assert.equal(plan.blocked,undefined);assert.deepEqual(plain(plan.updates.map(u=>u.data)),[{from:'/xua',to:'/bai-viet/moi'}]);
  assert.deepEqual(plain(plan.create.data),{from:'/bai-viet/cu',to:'/bai-viet/moi'});assert.match(plan.create.slug,/^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(redirects.redirectChanges('/moi','/cu',[r('a','/cu','/moi')]).blocked.id,'a');
});
test('chat dài không vượt dung lượng và vẫn giữ giới hạn 10 câu',()=>{
  const talk=n=>Array.from({length:n*2-1},(_,i)=>({role:i%2?'assistant':'user',text:'ế'.repeat(i%2?1500:300)}));
  const body=chat.chatPayload(talk(10));
  assert.equal(body.turns,10);assert.equal(body.messages.length,7);assert.ok(Buffer.byteLength(JSON.stringify(body))<16000);
  assert.equal(chat.parseChatInput(body).ok,true);
  assert.equal(chat.parseChatInput(chat.chatPayload(talk(11))).ok,false);
});
test('email báo khách và danh sách nhận tin',()=>{
  const m=mail.leadEmail({name:'An\r\nBcc: x@y.z',phone:'0903863797',message:'Cần R32',path:'/gas-lanh'},'https://tonphuc.id.vn',new Date('2026-12-24T01:00:00Z'));
  assert.ok(!/[\r\n]/.test(m.subject));assert.ok(m.text.includes('https://tonphuc.id.vn/gas-lanh'));assert.ok(m.text.includes('08:00'));
  assert.deepEqual(plain(mail.parseEmails('A@b.vn, a@b.vn;\nc@d.com sai@ <x>@y.z')),{emails:['a@b.vn','c@d.com'],invalid:['sai@','<x>@y.z']});
});
test('thống kê chỉ nhận đường dẫn công khai, bỏ bot',()=>{
  const ua='Mozilla/5.0 (iPhone)';
  assert.deepEqual(plain(stats.parseHit({kind:'view',path:'/gas-lanh/'},ua)),{kind:'view',path:'/gas-lanh'});
  for(const body of [null,{kind:'x',path:'/'},{kind:'view',path:'/admin/san-pham'},{kind:'view',path:'http://a'},{kind:'view',path:'/a?sdt=09'}])assert.equal(stats.parseHit(body,ua),null);
  assert.equal(stats.parseHit({kind:'view',path:'/'},'Googlebot/2.1'),null);
});
test('yêu cầu báo giá ở trang sản phẩm: chỉ cần số điện thoại, tên sản phẩm do máy chủ tra',()=>{
  const gas=load('gas');
  assert.equal(gas.productLabel({title:'Gas R32 Bình 9 Kg',packaging:'Bình 9kg'}),'Gas R32 Bình 9 Kg');
  assert.equal(gas.productLabel({title:'Gas R32',packaging:'9 kg'}),'Gas R32 (9 kg)');
  const lead=chat.parseLeadInput({phone:'+84 903 863 797',name:' '},'Gas R32 (9 kg)');
  assert.equal(lead.ok,true);assert.equal(lead.name,'Khách chưa để tên');assert.equal(lead.message,'Yêu cầu báo giá: Gas R32 (9 kg)');
  assert.equal(chat.parseLeadInput({phone:'123'},'Gas R32').ok,false);
  assert.equal(chat.parseLeadInput({phone:'0903863797',product:'khong-co'}).ok,false,'sản phẩm không có thật thì vẫn đòi tên và nội dung');
});
test('email khách có nút gọi, Zalo, quản trị và không chèn được HTML',()=>{
  const m=mail.leadEmail({name:'<img src=x onerror=1>',phone:'0903863797',message:'a</strong><a href="http://evil">',path:'/gas-r32',product:'Gas "R32" '+'x'.repeat(90)},'https://tonphuc.id.vn');
  for(const href of ['tel:0903863797','https://zalo.me/0903863797','https://tonphuc.id.vn/admin/khach-de-lai','https://tonphuc.id.vn/gas-r32'])assert.ok(m.html.includes(`href="${href}"`),href);
  assert.ok(!m.html.includes('<img')&&!m.html.includes('href="http://evil'));
  assert.ok(m.subject.startsWith('Yêu cầu báo giá: Gas "R32"')&&m.subject.endsWith('- 0903863797')&&m.subject.length<110);
});
