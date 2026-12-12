// Optional read-only bridge. Public records are explicitly unverified; the
// existing signed device mode remains available without changing its checks.
export async function onRequestGet({request,env}){
 const out=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const publicRead=env.ACCOUNTABILITY_PUBLIC_READ==='true';
 if(env.ACCOUNTABILITY_ENABLED!=='true'||(!publicRead&&!env.ACCOUNTABILITY))return out({ready:false},404);
 const assertion=request.headers.get('Cf-Access-Jwt-Assertion');
 if(!publicRead&&!assertion)return out({ready:false},403);
 const id=(new URL(request.url).searchParams.get('incident')||'').trim().toUpperCase();
 if(!/^[A-Z0-9-]{1,64}$/.test(id))return out({ready:false},400);
 try{
  const path='/api/command-summary/'+encodeURIComponent(id);
  const response=publicRead
   ?await fetch('https://accountability.washingtontwpfire.org'+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(5000)})
   :await env.ACCOUNTABILITY.fetch('https://internal.invalid'+path,{headers:{'Cf-Access-Jwt-Assertion':assertion}});
  if(!response.ok)return out({ready:false},response.status===403?403:503);
  const data=await response.json();
  if(data.ready!==true||(publicRead&&data.sourceTrust!=='public-unverified'))return out({ready:false},503);
  return out(data);
 }catch{return out({ready:false},503)}
}

