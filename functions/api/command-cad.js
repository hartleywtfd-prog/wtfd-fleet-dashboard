// Public board is intentionally redacted. Incident association requires an
// explicitly configured server-side CAD read token and deployment opt-in.
const ROOT = 'https://cad.washingtontwpfire.org';
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (body, status = 200) => Response.json(body, { status, headers });
export async function onRequestGet({ request, env }) {
  const incident = new URL(request.url).searchParams.get('incident') || '';
  if (incident && !/^[A-Za-z0-9-]{1,64}$/.test(incident)) return json({error:'Invalid incident'},400);
  const linked = !!incident && env.COMMAND_CAD_INCIDENT_LOOKUP === 'true' && !!env.CAD_READ_TOKEN;
  try {
    const target = ROOT + (linked ? '/api/dashboard' : '/api/board');
    const response = await fetch(target, {
      headers: linked ? { Authorization: 'Bearer ' + env.CAD_READ_TOKEN } : {},
      redirect:'error', signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw Error('CAD unavailable');
    const data = await response.json();
    if (!Array.isArray(data.units)) throw Error('Invalid CAD response');
    const health = data.health;
    const units = data.units.filter(u => u && typeof u.unit_id === 'string' &&
      (!linked || String(u.incident_id || '').toUpperCase() === incident.toUpperCase()))
      .map(u => ({unit_id:u.unit_id,status_code:u.status_code,
        presentInLatestSnapshot:u.presentInLatestSnapshot === true,
        assigned: linked ? true : u.assigned === true}));
    return json({ health: health ? { observed_utc:health.observed_utc,sql_ok:health.sql_ok,gap:health.gap } : null,
      incidentLinked:linked, units });
  } catch { return json({error:'CAD unavailable'},502); }
}
