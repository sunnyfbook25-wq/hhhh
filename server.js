const express = require('express');
const fetch = require('node-fetch');
const path = require('path');
const puppeteer = require('puppeteer');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Cyber Zone Game Definitions ────────────────────────────────────────────
const CYBER_GAMES = [
  // Fighting & Action
  { id: 103, slug: 'mortal-kombat', name: 'Mortal Kombat', category: 'Fighting', icon: '🐉', color: '#e94560' },
  { id: 145, slug: 'tekken', name: 'Tekken', category: 'Fighting', icon: '👊', color: '#ff6b35' },
  { id: 128, slug: 'streetfighter', name: 'Street Fighter', category: 'Fighting', icon: '🥊', color: '#2196f3' },
  { id: 143, slug: 'injustice', name: 'Injustice', category: 'Fighting', icon: '⚡', color: '#9c27b0' },
  { id: 141, slug: 'king-of-fighters', name: 'King of Fighters', category: 'Fighting', icon: '🔥', color: '#ff5722' },
  { id: 218, slug: 'dead-or-alive', name: 'Dead or Alive', category: 'Fighting', icon: '💀', color: '#607d8b' },
  { id: 273, slug: 'wwe-battlegrounds', name: 'WWE Battlegrounds', category: 'Fighting', icon: '🤼', color: '#f44336' },
  { id: 213, slug: 'sekiro', name: 'Sekiro', category: 'Fighting', icon: '⚔️', color: '#795548' },
  // Sports Sims
  { id: 85, slug: 'fifa', name: 'FIFA / EA FC', category: 'Sports', icon: '⚽', color: '#4caf50' },
  { id: 144, slug: 'pes', name: 'PES (eFootball)', category: 'Sports', icon: '⚽', color: '#2196f3' },
  { id: 91, slug: 'esports-basketball', name: 'Esports Basketball', category: 'Sports', icon: '🏀', color: '#ff9800' },
  { id: 89, slug: 'esports-ice-hockey', name: 'Esports Ice Hockey', category: 'Sports', icon: '🏒', color: '#00bcd4' },
  { id: 90, slug: 'esports-ufc', name: 'Esports UFC', category: 'Sports', icon: '🥋', color: '#d32f2f' },
  { id: 94, slug: 'esports-tennis', name: 'Esports Tennis', category: 'Sports', icon: '🎾', color: '#8bc34a' },
  { id: 99, slug: 'esports-cricket', name: 'Esports Cricket', category: 'Sports', icon: '🏏', color: '#009688' },
  // Esports
  { id: 97, slug: 'dota', name: 'Dota 2', category: 'Esports', icon: '🗡️', color: '#e91e63' },
  { id: 106, slug: 'league-of-legends', name: 'League of Legends', category: 'Esports', icon: '🏰', color: '#1a237e' },
  { id: 86, slug: 'counter-strike', name: 'Counter-Strike', category: 'Esports', icon: '🔫', color: '#4a148c' },
  { id: 109, slug: 'rocket-league', name: 'Rocket League', category: 'Esports', icon: '🚗', color: '#0277bd' },
  // Other
  { id: 136, slug: 'angry-birds', name: 'Angry Birds', category: 'Other', icon: '🐦', color: '#f44336' },
];

// ─── API: Get all available cyber games ─────────────────────────────────────
app.get('/api/games', (req, res) => {
  res.json(CYBER_GAMES);
});

// ─── API: Get live matches for a specific sport ─────────────────────────────
app.get('/api/matches/:sportId', async (req, res) => {
  try {
    const { sportId } = req.params;
    const sport = CYBER_GAMES.find(g => g.id == sportId);
    
    if (!sport) {
      return res.status(404).json({ error: 'Sport not found', matches: [] });
    }

    const slugPath = sport.slug.startsWith('/') ? sport.slug : 
                     (sport.slug.includes('/') ? sport.slug : 'cyber-zone/' + sport.slug);
    const url = `https://22play88.com/live/${slugPath}`;
    
    // Launch puppeteer to bypass WAF/Cloudflare
    const browser = await puppeteer.launch({ headless: "new", args: ['--no-sandbox'] });
    const page = await browser.newPage();
    
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    
    let capturedData = null;

    // Intercept network requests and look for the JSON API response
    page.on('response', async (response) => {
      const respUrl = response.url();
      if ((respUrl.includes('LiveFeed/Get1x2_VZip') || respUrl.includes('LiveFeed/GetLiveGames')) && !capturedData) {
        try {
          capturedData = await response.json();
        } catch (e) { }
      }
    });

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
    
    // Wait until we capture the data or timeout
    let waitCount = 0;
    while (!capturedData && waitCount < 10) {
      await new Promise(r => setTimeout(r, 1000));
      waitCount++;
    }
    
    let parsedMatches = [];
    if (capturedData) {
       parsedMatches = parseMatches(capturedData, sportId);
    }

    await browser.close();

    res.json({ matches: parsedMatches, source: 'puppeteer-intercept', raw: capturedData });
  } catch (error) {
    console.error(`Error fetching matches for sport ${req.params.sportId}:`, error.message);
    res.status(500).json({ error: error.message, matches: [] });
  }
});

// ─── API: Get match counts for all games (for homepage) ─────────────────────
app.get('/api/games-with-counts', async (req, res) => {
  // Bypassing counts logic for now to prevent slowing down the homepage
  // We will just return the games array
  res.json({ games: CYBER_GAMES.map(g => ({ ...g, liveCount: 0 })), raw: null });
});

// ─── API: Get stream URL for a video ID ─────────────────────────────────────
app.post('/api/stream', async (req, res) => {
  const { videoId } = req.body;
  if (!videoId) return res.status(400).json({ error: 'videoId is required' });

  try {
    const browser = await puppeteer.launch({ headless: "new", args: ['--no-sandbox'] });
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    
    // Go to the origin first to get Cloudflare cookies and pass WAF
    await page.goto('https://22play88.com', { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
    
    // We execute the fetch inside the browser context to bypass WAF
    const data = await page.evaluate(async (vid) => {
      try {
        const response = await fetch('https://22play88.com/cinema', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            AppId: 3, AppVer: 1064, VpcVer: "1.0.17",
            Language: "en", Token: "", VideoId: vid
          })
        });
        return await response.json();
      } catch (e) {
        return { error: e.message };
      }
    }, videoId);

    await browser.close();
    
    console.log(`Stream for ${videoId}:`, JSON.stringify(data).substring(0, 200));
    res.json(data);
  } catch (error) {
    console.error('Stream fetch error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ─── PROXY: HLS stream proxy to avoid CORS ──────────────────────────────────
app.get('/api/proxy', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'url required' });

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Origin': 'https://22play88.com',
        'Referer': 'https://22play88.com/'
      }
    });

    const contentType = response.headers.get('content-type');
    if (contentType) res.set('Content-Type', contentType);

    if (url.includes('.m3u8')) {
      let text = await response.text();
      const baseUrl = url.substring(0, url.lastIndexOf('/') + 1);
      text = text.replace(/^(?!#)(.+\.ts.*)$/gm, (match) => {
        const fullUrl = match.startsWith('http') ? match : baseUrl + match;
        return '/api/proxy?url=' + encodeURIComponent(fullUrl);
      });
      text = text.replace(/^(?!#)(.+\.m3u8.*)$/gm, (match) => {
        const fullUrl = match.startsWith('http') ? match : baseUrl + match;
        return '/api/proxy?url=' + encodeURIComponent(fullUrl);
      });
      res.set('Content-Type', 'application/vnd.apple.mpegurl');
      res.send(text);
    } else {
      const buffer = await response.buffer();
      res.send(buffer);
    }
  } catch (error) {
    console.error('Proxy error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ─── Serve stream page ──────────────────────────────────────────────────────
app.get('/watch/:slug', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'stream.html'));
});

// ─── Helpers ────────────────────────────────────────────────────────────────
function parseMatches(data, sportId) {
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
        
        // If we found a game object with an ID and it's not a root node
        if (id && !seenIds.has(id)) {
          // Look for teams or name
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
            
            // Check nested properties for video IDs (sometimes they are deep)
            if (!match.videoId && obj.Video) match.videoId = obj.Video;
            
            matches.push(match);
          }
        }
        // Recurse into sub-objects
        Object.values(obj).forEach(v => traverse(v, depth + 1));
      }
    };
    traverse(data);
  } catch (e) {
    console.error('Parse error:', e.message);
  }
  return matches;
}

app.listen(PORT, () => {
  console.log(`\n🔥 Cyber Zone Stream Viewer running at http://localhost:${PORT}\n`);
});
