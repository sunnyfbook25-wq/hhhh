import { CYBER_GAMES } from '../_shared/games.js';

export async function onRequest(context) {
  return new Response(JSON.stringify(CYBER_GAMES), {
    headers: { 'Content-Type': 'application/json' }
  });
}
