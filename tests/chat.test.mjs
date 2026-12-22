import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
function load(path,modules={}){const exports={};const source=ts.transpileModule(readFileSync(new URL(`../lib/${path}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInNewContext(source,{exports,require:name=>{assert.ok(name in modules,name);return modules[name];}},{timeout:1000});return exports;}
const gas=load('gas');const chat=load('chat',{'./gas':gas});
const J=JSON.stringify;
const msgs=(...t)=>t.map((text,i)=>({role:i%2===0?'user':'assistant',text}));

test('kiểm đầu vào chat',()=>{
  assert.equal(chat.parseChatInput({messages:[]}).ok,false);
  assert.equal(chat.parseChatInput({messages:[{role:'assistant',text:'chào'}]}).ok,false,'tin cuối phải của khách');
  assert.equal(chat.parseChatInput({messages:[{role:'system',text:'x'}]}).ok,false,'vai lạ bị chặn');
  const long=chat.parseChatInput({messages:[{role:'user',text:'a'.repeat(301)}]});assert.equal(long.ok,false);assert.match(long.error,/300/);
  const many=Array.from({length:11},()=>({role:'user',text:'hi'}));assert.equal(chat.parseChatInput({messages:many}).ok,false);
  const ok=chat.parseChatInput({messages:Array.from({length:9},(_, i)=>({role:i%2?'assistant':'user',text:i%2?'x'.repeat(2000):'hỏi gas'})).slice(0,9)});
  assert.equal(ok.ok,true);assert.ok(ok.messages.length<=7,'chỉ giữ vài tin gần nhất');assert.ok(ok.messages.every(m=>m.text.length<=600),'cắt độ dài lịch sử');
});
test('số điện thoại và lead',()=>{
  assert.equal(chat.normalizePhone('0903.863.797'),'0903863797');
  assert.equal(chat.normalizePhone('+84 903 863 797'),'0903863797');
  assert.equal(chat.normalizePhone('12345'),null);
  assert.equal(chat.normalizePhone('0903863797123'),null);
  assert.equal(chat.parseLeadInput({name:'An',phone:'abc',message:'cần gas'}).ok,false);
  assert.equal(chat.parseLeadInput({name:'',phone:'0903863797',message:'x'}).ok,false);
  const lead=chat.parseLeadInput({name:' An ',phone:'0903 863 797',message:'Cần báo giá R32',path:'/gas-lanh',website:''});
  assert.equal(lead.ok,true);assert.equal(lead.phone,'0903863797');assert.equal(lead.name,'An');
  assert.equal(chat.parseLeadInput({name:'An',phone:'0903863797',message:'x',path:'http://evil'}).path,null);
});
const products=[
  {slug:'gas-r32-naron',title:'Gas Lạnh R32 Trung Quốc Naron Bình 9.5 Kg',url:'/gas-r32-naron',text:'Loại ga: R32. Giá: Liên hệ'},
  {slug:'gas-r410a-taisei',title:'Gas Lạnh R410A Ấn Độ Taisei Bình 11.3 Kg',url:'/gas-r410a-taisei',text:'Loại ga: R410A. Xuất xứ: Ấn Độ'},
  {slug:'ong-dong',title:'Ống đồng cuộn',url:'/ong-dong',text:'Ống đồng'}];
const articles=[{slug:'r32-co-doc-khong',title:'Gas R32 có độc không',url:'/bai-viet/r32-co-doc-khong',text:'Bài về R32'}];
test('chọn dữ liệu liên quan',()=>{
  const c=chat.rankCandidates(msgs('Gas R32 bình 9.5kg còn không?'),products,articles);
  assert.equal(c[0].slug,'gas-r32-naron');assert.ok(c.some(x=>x.slug==='r32-co-doc-khong'));assert.ok(!c.some(x=>x.slug==='gas-r410a-taisei'));
  assert.equal(chat.rankCandidates(msgs('thời tiết hôm nay thế nào'),products,articles).length,0,'câu ngoài phạm vi không kéo sản phẩm');
  const follow=chat.rankCandidates(msgs('Gas R410A Taisei','ok','bình bao nhiêu kg?'),products,articles);assert.ok(follow.some(x=>x.slug==='gas-r410a-taisei'),'dùng cả câu hỏi trước');
});
const cand=chat.rankCandidates(msgs('gas r32'),products,articles);
test('đầu ra: dựng liên kết từ slug có thật, bỏ link tự viết',()=>{
  const r=chat.parseChatOutput(J({answer:'Tôn Phúc có gas R32 Naron, xem tại https://evil.com và [đây](http://x.y). Bạn gọi hotline để được báo giá nhé.',products:['gas-r32-naron','khong-co','r32-co-doc-khong'],articles:['r32-co-doc-khong'],offer_contact:true}),cand);
  assert.ok(r);assert.ok(!/https?:|evil/.test(r.answer));
  assert.equal(J(r.links.map(l=>l.url)),J(['/gas-r32-naron','/bai-viet/r32-co-doc-khong']));assert.equal(r.offerContact,true);
});
test('đầu ra: chặn giá, chính sách và chữ không dấu',()=>{
  assert.equal(chat.parseChatOutput(J({answer:'Gas R32 giá 1.200.000 đồng một bình, bạn mua nhé.',offer_contact:false}),cand),null,'giá khi dữ liệu Liên hệ');
  assert.equal(chat.parseChatOutput(J({answer:'Bên mình giao hàng miễn phí trong ngày cho khách ở TP.HCM.',offer_contact:false}),cand),null,'chính sách không có trong dữ liệu');
  assert.equal(chat.parseChatOutput(J({answer:'Gas R32 hien dang co ban tai cua hang, ban goi hotline de duoc tu van them nhe.',offer_contact:false}),cand),null,'không dấu');
  assert.equal(chat.parseChatOutput('không phải json',cand),null);
  assert.equal(chat.parseChatOutput(J({answer:'x'.repeat(901),offer_contact:false}),cand),null);
  const withPrice=[{...cand[0],price:true}];
  assert.ok(chat.parseChatOutput(J({answer:'Sản phẩm này có giá 1.200.000 đồng theo dữ liệu cửa hàng.',offer_contact:false}),withPrice),'có giá số thì được nêu');
  const withPolicy=[{...cand[0],facts:'Giao hàng tận nơi ở Thành Phố Hồ Chí Minh'}];
  assert.ok(chat.parseChatOutput(J({answer:'Theo thông tin cửa hàng có giao hàng tận nơi ở TP. Hồ Chí Minh.',offer_contact:false}),withPolicy));
});
test('đầu ra: không báo nhầm mã gas là giá; cho phép nói chưa có thông tin chính sách',()=>{
  assert.ok(chat.parseChatOutput(J({answer:'Gas R32 được dùng trong máy lạnh dân dụng. Bạn gọi hotline để được tư vấn thêm nhé.',offer_contact:true}),cand));
  assert.ok(chat.parseChatOutput(J({answer:'Gas R410A đ có bình 11.3 kg theo mô tả sản phẩm của cửa hàng.',offer_contact:true}),cand));
  assert.ok(chat.parseChatOutput(J({answer:'Xin lỗi, website chưa có thông tin về chính sách giao hàng và bảo hành. Bạn vui lòng gọi hotline nhé.',offer_contact:true}),cand));
  assert.equal(chat.parseChatOutput(J({answer:'Gas R32 giá 500 nghìn một bình bạn nhé, mua ngay hôm nay đi.',offer_contact:false}),cand),null);
  assert.equal(chat.parseChatOutput(J({answer:'Gas R32 chỉ 1.200.000đ mỗi bình thôi bạn ạ, rất rẻ đó.',offer_contact:false}),cand),null);
});
test('đầu ra: nhắc tên chủ đề để mời liên hệ thì được, khẳng định thì không',()=>{
  assert.ok(chat.parseChatOutput(J({answer:'Về chính sách chiết khấu cho đại lý, mời bạn liên hệ hotline để được tư vấn chi tiết nhé.',offer_contact:true}),cand));
  assert.equal(chat.parseChatOutput(J({answer:'Đại lý được chiết khấu 10 phần trăm khi lấy số lượng lớn, bạn liên hệ hotline nhé.',offer_contact:true}),cand),null);
});
