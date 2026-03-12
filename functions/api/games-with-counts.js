import { CYBER_GAMES } from '../_shared/games.js';

export async function onRequest(context) {
  const gamesWithCounts = CYBER_GAMES.map(g => ({ ...g, liveCount: 0 }));
  return new Response(JSON.stringify({ games: gamesWithCounts, raw: null }), {
    headers: { 'Content-Type': 'application/json' }
  });
}
