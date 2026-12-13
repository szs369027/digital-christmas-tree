const ROOT = Deno.env.get('SUPABASE_URL');
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const LIMIT = 15 * 1024 * 1024;
const headers = {'Access-Control-Allow-Origin':'https://szs369027.github.io','Access-Control-Allow-Headers':'content-type,x-edit-token','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply = (value, status=200) => new Response(JSON.stringify(value), {status,headers});
async function db(path, method='GET', body) {
  const r = await fetch(ROOT+'/rest/v1/christmas_works'+path,{method,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation'},body:body ? JSON.stringify(body):undefined});
  const data=await r.json(); return {ok:r.ok,status:r.status,data};
}
async function hash(token) {return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');}
function valid(b) {
  if (!b || b.app!=='xmas-letter' || !b.letter || typeof b.letter.body!=='string' || !Array.isArray(b.photos) || b.photos.length>12) return false;
  if (Object.values(b.letter).some(v=>typeof v!=='string' || v.length>30000)) return false;
  if(b.photos.some(p=>!p || typeof p.data!=='string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.data))) return false;
  return !b.music || (typeof b.music.name==='string' && typeof b.music.data==='string' && /^data:audio\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/.test(b.music.data));
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers});
  try {
    const u=new URL(req.url);
    if(req.method==='GET') {
      const id=u.searchParams.get('id');
      if(!/^[0-9a-f-]{36}$/.test(id||'')) return reply({error:'作品地址无效'},400);
      if(u.searchParams.has('since')) { const check=await db('?id=eq.'+id+'&select=revision'); if(!check.ok) return reply({error:'读取失败'},503); if(check.data[0]?.revision===Number(u.searchParams.get('since'))) return reply({unchanged:true}); }
      const r=await db('?id=eq.'+id+'&select=id,bundle,revision,updated_at');
      if(!r.ok) return reply({error:'作品读取失败，请稍后重试'},503);
      return r.data.length ? reply(r.data[0]) : reply({error:'作品不存在'},404);
    }
    if(req.method!=='POST') return reply({error:'不支持的请求'},405);
    if(Number(req.headers.get('content-length')||0)>LIMIT+4096) return reply({error:'作品超过15MB，请缩短音乐或减少照片'},413);
    const reader=req.body?.getReader(); let size=0; const chunks=[];
    if(!reader) return reply({error:'缺少内容'},400);
    while(true){const {done,value}=await reader.read(); if(done)break; size+=value.length; if(size>LIMIT+4096){await reader.cancel();return reply({error:'作品超过15MB，请缩短音乐或减少照片'},413);} chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0; for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
    const b=JSON.parse(new TextDecoder().decode(bytes));
    const token=req.headers.get('x-edit-token')||'';
    if(!/^[a-f0-9]{64}$/.test(token)) return reply({error:'管理链接无效'},403);
    const edit_hash=await hash(token);
    if(b.action==='create') {
      if(!valid(b.bundle)) return reply({error:'作品内容格式无效'},400);
      const id=crypto.randomUUID();
      for(let slot=1;slot<=20;slot++){
        const r=await db('','POST',{id,slot,edit_hash,bundle:b.bundle});
        if(r.ok) return reply({id,revision:1},201);
        if(r.data.code!=='23505') return reply({error:'创建失败，作品可能超过15MB'},400);
      }
      return reply({error:'作品库已满，请联系网站所有者'},409);
    }
    if(!/^[0-9a-f-]{36}$/.test(b.id||'')) return reply({error:'作品地址无效'},400);
    const match='?id=eq.'+b.id+'&edit_hash=eq.'+edit_hash;
    const owner=await db(match+'&select=id,revision');
    if(!owner.ok) return reply({error:'服务暂时不可用'},503);
    if(!owner.data.length) return reply({error:'管理链接无效或没有修改权限'},403);
    if(b.action==='verify') return reply(owner.data[0]);
    if(b.action!=='save' || !valid(b.bundle)) return reply({error:'作品内容格式无效'},400);
    if(!Number.isInteger(b.revision) || owner.data[0].revision!==b.revision) return reply({error:'作品已在其他窗口修改，请先备份本地作品，再刷新页面'},409);
    const r=await db(match+'&revision=eq.'+b.revision,'PATCH',{bundle:b.bundle,revision:b.revision+1,updated_at:new Date().toISOString()});
    if(!r.ok) return reply({error:'保存失败，作品可能超过15MB'},400);
    if(!r.data.length) return reply({error:'作品发生冲突，请备份后刷新'},409);
    return reply({id:b.id,revision:r.data[0].revision,updated_at:r.data[0].updated_at});
  }catch{return reply({error:'请求处理失败，请稍后重试'},400);}
});
