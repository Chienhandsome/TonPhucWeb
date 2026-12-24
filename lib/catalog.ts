import content from '@/data/public-content.json';
import {getPublishedPosts} from '@/lib/posts';
import {cache} from 'react';
import {usageOf} from '@/lib/gas';
import {publicRecords,claimedPaths} from '@/lib/cms/public';
import {hasDescription, type CmsRecord} from '@/lib/cms/config';

export type ContentBlock = {type: string; text?: string; src?: string; alt?: string; rows?: string[][]; links?: {text: string; href: string}[]};
export type Product = {slug: string; title: string; category: string; image: string | null; source: string; blocks: ContentBlock[];excerpt?:string;sku?:string;stock?:string;featured?:boolean;brand?:string;origin?:string;packaging?:string;usage?:string};
export type Category = {slug: string; title: string; children?: {slug: string; title: string}[]};
export type Article = {slug: string; title: string; image: string | null; excerpt: string; blocks: ContentBlock[]; href?: string; date?: string};
// Explicit snapshot of public source content, independent of Supabase posts.
// This is not a fallback for database errors. Supabase errors remain visible.
export const products = content.products as Product[];
export const categories = content.categories as Category[];
export const contact = content.contact;
export const brand = {logo: content.logo, photo: content.hero};
export const aboutBlocks = content.about as ContentBlock[];
/** Bản ghi CMS thành sản phẩm công khai; dùng chung cho trang thật và trang xem trước. */
export function toProduct(r: Pick<CmsRecord,'slug'|'title'|'data'>, category: string): Product {
 const d=r.data;const list=(blocks?: ContentBlock[])=>(blocks||[]).map(b=>b.text).filter(Boolean).join(' ')||undefined;
 return {slug:r.slug,title:r.title,category,image:d.image||null,source:'cms',blocks:d.blocks||[],excerpt:(d.excerpt||'').trim()||undefined,sku:d.sku||undefined,stock:d.stock_status||undefined,featured:!!d.featured,brand:d.brand||undefined,origin:d.origin||undefined,packaging:list(d.packaging),usage:usageOf([{text:d.excerpt||''},...(d.blocks||[])])||undefined};
}
export const getCatalog=cache(async()=>{
 const [rows,claimed]=await Promise.all([publicRecords(),claimedPaths()]);
 const cats=rows.filter(r=>r.kind==='product_category');
 const dbCategories:Category[]=cats.filter(r=>!r.data.parent_id).sort((a,b)=>(a.data.sort_order||0)-(b.data.sort_order||0)).map(r=>({slug:r.slug,title:r.title,children:cats.filter(c=>c.data.parent_id===r.id).map(c=>({slug:c.slug,title:c.title}))}));
 // Snapshot JSON chỉ dùng khi CMS chưa có nội dung nào. Nếu không, xóa hẳn hoặc đổi đường dẫn một mục sẽ làm bản cũ hiện lại.
 const useSnapshot=claimed.size===0;
 const dbProducts:Product[]=rows.filter(r=>r.kind==='product'&&hasDescription(r.data)&&cats.some(c=>c.id===r.data.category_id&&!c.data.parent_id)).sort((a,b)=>(a.data.sort_order||0)-(b.data.sort_order||0)).map(r=>toProduct(r,cats.find(c=>c.id===r.data.category_id)!.slug));
 const combinedCategories=useSnapshot?categories:dbCategories;
 const combinedProducts=useSnapshot?products:dbProducts;
 const find=(slug:string)=>{for(const c of combinedCategories){if(c.slug===slug)return {...c,parent:null};const child=c.children?.find(x=>x.slug===slug);if(child)return {...child,children:[],parent:c};}return null;};
 const inCategory=(slug?:string)=>{if(!slug)return combinedProducts;const cat=find(slug);if(!cat)return [];if(!cat.parent)return combinedProducts.filter(p=>p.category===slug);const dbChild=cats.find(c=>c.slug===slug);if(dbChild){const ids=new Set(rows.filter(r=>r.kind==='product'&&r.data.secondary_category_id===dbChild.id).map(r=>r.slug));return combinedProducts.filter(p=>ids.has(p.slug));}return productsInCategory(slug);};
 // Menu và trang chủ chỉ hiện nhóm đang có sản phẩm; địa chỉ của nhóm trống vẫn mở được.
 const shownCategories=combinedCategories.map(c=>({...c,children:c.children?.filter(child=>inCategory(child.slug).length>0)})).filter(c=>inCategory(c.slug).length>0);
 return {products:combinedProducts,categories:shownCategories,findCategory:find,productsInCategory:inCategory};
});
export function findCategory(slug: string) {
  for (const category of categories) {
    if (category.slug === slug) return {...category, parent: null};
    const child = category.children?.find(item => item.slug === slug);
    if (child) return {...child, children: [], parent: category};
  }
  return null;
}
export function productsInCategory(slug?: string) {
  if (!slug) return products;
  const category = findCategory(slug);
  if (!category) return [];
  if (!category.parent) return products.filter(product => product.category === slug);
  const term = category.title.match(/R\s?\d+[a-z]?/i)?.[0]?.replace(/\s/g, '').toLowerCase();
  return products.filter(product => product.category === category.parent.slug && (term ? product.title.toLowerCase().includes(term) : product.title.toLowerCase().includes(category.title.toLowerCase())));
}
export const getArticles = cache(async (): Promise<Article[]> => {
  const [cms,claimed]=await Promise.all([publicRecords(),claimedPaths()]);
  const posts = await getPublishedPosts();
  const articles: Article[] = posts.map(post => ({slug: post.slug, title: post.title, image: post.cover_image, excerpt: post.excerpt || '', blocks: [{type: 'paragraph', text: post.content || post.excerpt || ''}], href: `/bai-viet/${post.slug}`}));
  const known = new Set(articles.map(article => article.slug));
  // Bài có ngày đăng xếp theo ngày đó, chưa có thì theo lúc nhập. Sửa bài cũ không đẩy bài lên đầu.
  const when=(r: CmsRecord)=>Date.parse(r.data.published_at||r.created_at)||0;
  const cmsArticles=cms.filter(r=>r.kind==='article').sort((a,b)=>when(b)-when(a)||(a.data.sort_order||0)-(b.data.sort_order||0)||a.slug.localeCompare(b.slug)).map(r=>({slug:r.slug,title:r.title,image:r.data.image||null,excerpt:r.data.excerpt||'',blocks:r.data.blocks||[],href:`/bai-viet/${r.slug}`,date:r.data.published_at||undefined}));
  return [...cmsArticles,...articles.filter(a=>!claimed.has('/bai-viet/'+a.slug)), ...(claimed.size?[]:(content.articles as Article[]).filter(article => !known.has(article.slug)))];
});
