// Optional read-only bridge. The receiving Accountability Worker verifies
// the signed Access assertion with the separate Command proxy audience.
export async function onRequestGet({request,env}){
 const out=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(env.ACCOUNTABILITY_ENABLED!=='true'||!env.ACCOUNTABILITY)return out({ready:false},404);
 const assertion=request.headers.get('Cf-Access-Jwt-Assertion');
 if(!assertion)return out({ready:false},403);
 const id=(new URL(request.url).searchParams.get('incident')||'').trim().toUpperCase();
 if(!/^[A-Z0-9-]{1,64}$/.test(id))return out({ready:false},400);
 try{
  const response=await env.ACCOUNTABILITY.fetch('https://internal.invalid/api/command-summary/'+encodeURIComponent(id),{headers:{'Cf-Access-Jwt-Assertion':assertion}});
  if(!response.ok)return out({ready:false},response.status===403?403:503);
  const data=await response.json();
  if(data.ready!==true)return out({ready:false},503);
  return out(data);
 }catch{return out({ready:false},503)}
}
