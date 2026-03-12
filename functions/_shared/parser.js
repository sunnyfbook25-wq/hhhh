export function parseMatches(data, sportId) {
  const matches = [];
  const seenIds = new Set();

  try {
    const traverse = (obj, depth = 0) => {
      if (!obj || depth > 20) return;
      if (Array.isArray(obj)) {
        obj.forEach(item => traverse(item, depth + 1));
        return;
      }
      if (typeof obj === 'object') {
        const id = obj.I || obj.Id || obj.GameId;
        
        if (id && !seenIds.has(id)) {
          const name = obj.N || obj.Name || (obj.O1 ? `${obj.O1} vs ${obj.O2}` : null) || (obj.HN ? `${obj.HN} vs ${obj.AN}` : null);
          
          if (name) {
            seenIds.add(id);
            const match = {
              id: id,
              name: name,
              team1: obj.O1 || obj.HN || '',
              team2: obj.O2 || obj.AN || '',
              videoId: obj.VI || obj.VideoId || obj.AE || null,
              sportId: obj.SI || obj.SportId || sportId,
            };
            
            if (!match.videoId && obj.Video) match.videoId = obj.Video;
            matches.push(match);
          }
        }
        Object.values(obj).forEach(v => traverse(v, depth + 1));
      }
    };
    traverse(data);
  } catch (e) {
    console.error('Parse error:', e.message);
  }
  return matches;
}
