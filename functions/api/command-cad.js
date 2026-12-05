import {verifyRecentIncident} from './active911.js';
// CAD incident association is internal RPC. Public fallback is redacted.
const ROOT = 'https://cad.washingtontwpfire.org';
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (body, status = 200) => Response.json(body, { status, headers });
export async function onRequestGet(context) { return handleCad(context); }
export async function handleCad({request, env}, verify = verifyRecentIncident) {
  const incident = new URL(request.url).searchParams.get('incident') || '';
  if (incident && !/^[A-Za-z0-9-]{1,64}$/.test(incident)) return json({error:'Invalid incident'},400);
  // Only recent Active911-confirmed dispatches can reach the private CAD service.
  let linked = false;
  try {
    let data;
    if (incident && env.COMMAND_CAD_INCIDENT_LOOKUP === 'true') {
      try { linked = await verify(env, incident); } catch { linked = false; }
    }
    if (linked) {
      if (!env.COMMAND_CAD) throw new Error('CAD binding unavailable');
      data = await env.COMMAND_CAD.incidentResources(incident);
      if (data?.incidentLinked !== true) throw new Error('Invalid incident response');
    } else if (env.COMMAND_CAD) {
      try {
        data = await env.COMMAND_CAD.overallResources();
        if (data?.incidentLinked !== false || !Array.isArray(data.units)) throw Error('Invalid overall response');
      } catch { data = null; }
    }
    if (!linked && !data) {
      const response = await fetch(ROOT + '/api/board', {redirect:'error',signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error('CAD unavailable');
      data = await response.json();
    }
    if (!Array.isArray(data.units)) throw new Error('Invalid CAD response');
    const health = data.health;
    const units = data.units.filter(u => u && typeof u.unit_id === 'string')
      .map(u => ({unit_id:u.unit_id,status_code:u.status_code,
        presentInLatestSnapshot:u.presentInLatestSnapshot === true,
        assigned: linked ? true : u.assigned === true}));
    return json({health:health ? {observed_utc:health.observed_utc,sql_ok:health.sql_ok,gap:health.gap} : null,
      incidentLinked:linked,units});
  } catch { return json({error:'CAD unavailable'},502); }
}
