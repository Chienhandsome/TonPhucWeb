import {NextFetchEvent,NextRequest,NextResponse} from 'next/server';
import {createServerClient} from '@supabase/ssr';

// Bảng chuyển hướng giữ trong bộ nhớ 60 giây để không hỏi database ở mỗi lượt xem.
let redirects:Map<string,string>|null=null;let loadedAt=0;let loading:Promise<void>|null=null;
async function loadRedirects(url:string,key:string){
 const query=new URLSearchParams({select:'data',kind:'eq.redirect',status:'eq.published',deleted_at:'is.null',limit:'1000'});
 const response=await fetch(`${url}/rest/v1/cms_records?${query}`,{headers:{apikey:key},cache:'no-store',signal:AbortSignal.timeout(3000)});
 if(!response.ok)throw new Error(`HTTP ${response.status}`);
 const rows:any[]=await response.json();
 redirects=new Map(rows.filter(r=>typeof r?.data?.from==='string'&&typeof r.data.to==='string').map(r=>[r.data.from,r.data.to]));
}
async function redirectFor(path:string,url:string,key:string,event:NextFetchEvent){
 if(Date.now()-loadedAt>60_000){
  // Lỗi thì dùng bảng cũ và thử lại sau 60 giây; không chặn cả web chỉ vì thiếu bảng chuyển hướng.
  loading??=loadRedirects(url,key).catch(error=>console.error('[redirects]',error?.message)).finally(()=>{loadedAt=Date.now();loading=null;});
  if(!redirects)await loading;else event.waitUntil(loading);
 }
 return redirects?.get(path);
}
export async function middleware(request:NextRequest,event:NextFetchEvent){
 const path=request.nextUrl.pathname;
 const headers=new Headers(request.headers);headers.set('x-cms-path',path);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(url&&key&&path.startsWith('/admin')){
  let response=NextResponse.next({request:{headers}});
  const sb=createServerClient(url,key,{cookies:{getAll:()=>request.cookies.getAll(),setAll:values=>{values.forEach(({name,value})=>request.cookies.set(name,value));headers.set('cookie',request.cookies.toString());response=NextResponse.next({request:{headers}});values.forEach(({name,value,options})=>response.cookies.set(name,value,options));}}});
  await sb.auth.getUser();
  return response;
 }
 if(url&&key){
  const to=await redirectFor(path,url,key,event);
  if(to&&/^\/[a-zA-Z0-9/_-]*$/.test(to)&&!to.startsWith('//')&&to!==path&&!to.startsWith('/admin'))return NextResponse.redirect(new URL(to,request.url),301);
 }
 return NextResponse.next({request:{headers}});
}
export const config={matcher:['/((?!api|_next|source|banners|chat/|favicon|robots.txt|sitemap.xml|share-image).*)']};
