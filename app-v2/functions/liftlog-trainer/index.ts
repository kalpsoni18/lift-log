import { createClient } from 'npm:@supabase/supabase-js@2';
import { validatePlan } from './validate.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const claim = (token: string, k: string) => { try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))[k]; } catch { return undefined; } };
const UUID = /^[0-9a-f-]{36}$/i;

// Trainer and linking actions. The caller is always taken from the token; trainers need role=trainer AND an aal2 (two-step) session.
// Trainers can read an athlete's logs through RLS and can replace the plan here. Nothing here can edit logs.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: 'Not signed in' }, 401);
  const uid = user.id;
  const body = await req.json().catch(() => ({}));

  const { data: me } = await admin.from('liftlog_profiles').select('role').eq('id', uid).maybeSingle();
  const isTrainer = me?.role === 'trainer';
  const trainerOk = isTrainer && claim(token, 'aal') === 'aal2';
  const denied = () => json({ error: isTrainer ? 'Two-step verification is required for trainer tools' : 'Trainer mode is off' }, 403);
  const isLinked = async (athleteId: unknown) => {
    if (typeof athleteId !== 'string' || !UUID.test(athleteId)) return false;
    const { count } = await admin.from('liftlog_coach_links').select('athlete_id', { count: 'exact', head: true }).eq('trainer_id', uid).eq('athlete_id', athleteId);
    return (count ?? 0) > 0;
  };
  const names = async (ids: string[]) => {
    if (!ids.length) return [];
    const { data } = await admin.from('liftlog_profiles').select('id,name').in('id', ids);
    return ids.map((id) => ({ id, name: data?.find((p) => p.id === id)?.name ?? 'Unnamed' }));
  };

  switch (body.action) {
    case 'link': { // an athlete enters a trainer's invite code
      const code = String(body.code ?? '').trim().toUpperCase();
      if (!/^[A-Z0-9]{6,16}$/.test(code)) return json({ error: 'That code looks wrong' }, 400);
      const { data: t } = await admin.from('liftlog_profiles').select('id,name').eq('invite_code', code).eq('role', 'trainer').maybeSingle();
      if (!t) return json({ error: 'Code not found' }, 404);
      if (t.id === uid) return json({ error: "That's your own code" }, 400);
      const { error } = await admin.from('liftlog_coach_links').upsert({ trainer_id: t.id, athlete_id: uid }, { onConflict: 'trainer_id,athlete_id' });
      if (error) return json({ error: error.message }, 500);
      return json({ trainer: { id: t.id, name: t.name ?? 'Your trainer' } });
    }
    case 'mylinks': {
      const { data: asAthlete } = await admin.from('liftlog_coach_links').select('trainer_id').eq('athlete_id', uid);
      const trainers = await names((asAthlete ?? []).map((l) => l.trainer_id));
      let athletes: { id: string; name: string }[] = [];
      if (trainerOk) {
        const { data } = await admin.from('liftlog_coach_links').select('athlete_id').eq('trainer_id', uid);
        athletes = await names((data ?? []).map((l) => l.athlete_id));
      }
      return json({ trainers, athletes });
    }
    case 'unlink': { // either side can end a link
      const { trainerId, athleteId } = body;
      let q = admin.from('liftlog_coach_links').delete();
      if (typeof trainerId === 'string' && UUID.test(trainerId)) q = q.eq('athlete_id', uid).eq('trainer_id', trainerId);
      else if (typeof athleteId === 'string' && UUID.test(athleteId)) q = q.eq('trainer_id', uid).eq('athlete_id', athleteId);
      else return json({ error: 'Say who to unlink' }, 400);
      const { error } = await q;
      return error ? json({ error: error.message }, 500) : json({ ok: true });
    }
    case 'plan': {
      if (!trainerOk) return denied();
      if (!(await isLinked(body.athleteId))) return json({ error: 'Not linked to that athlete' }, 403);
      const { data } = await admin.from('liftlog_plans').select('plan,version,note').eq('user_id', body.athleteId).maybeSingle();
      return json({ plan: data?.plan ?? null, version: data?.version ?? 0, note: data?.note ?? null });
    }
    case 'push': {
      if (!trainerOk) return denied();
      if (!(await isLinked(body.athleteId))) return json({ error: 'Not linked to that athlete' }, 403);
      const bad = validatePlan(body.plan);
      if (bad) return json({ error: bad }, 400);
      const note = typeof body.note === 'string' ? body.note.slice(0, 200) : null;
      const { data: cur } = await admin.from('liftlog_plans').select('version').eq('user_id', body.athleteId).maybeSingle();
      const version = (cur?.version ?? 0) + 1;
      const { version: _v, updatedAt: _u, ...plan } = body.plan; // version lives in its own column
      const { error } = await admin.from('liftlog_plans').upsert({ user_id: body.athleteId, plan, version, note, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) return json({ error: error.message }, 500);
      return json({ version });
    }
    default:
      return json({ error: 'Unknown action' }, 400);
  }
});
