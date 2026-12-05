// CAD incident association is internal RPC. Public fallback is redacted.
const ROOT = 'https://cad.washingtontwpfire.org';
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (body, status = 200) => Response.json(body, { status, headers });
export async function onRequestGet({request, env}) {
  const incident = new URL(request.url).searchParams.get('incident') || '';
  if (incident && !/^[A-Za-z0-9-]{1,64}$/.test(incident)) return json({error:'Invalid incident'},400);
  // Explicit opt-in is required: protect this Pages endpoint before enabling.
  const linked = !!incident && env.COMMAND_CAD_INCIDENT_LOOKUP === 'true';
  try {
    let data;
    if (linked) {
      if (!env.COMMAND_CAD) throw new Error('CAD binding unavailable');
      data = await env.COMMAND_CAD.incidentResources(incident);
      if (data?.incidentLinked !== true) throw new Error('Invalid incident response');
    } else {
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
