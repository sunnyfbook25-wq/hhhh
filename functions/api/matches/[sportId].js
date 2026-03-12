import puppeteer from '@cloudflare/puppeteer';
import { CYBER_GAMES } from '../../_shared/games.js';
import { parseMatches } from '../../_shared/parser.js';

export async function onRequest(context) {
  const { sportId } = context.params;
  const sport = CYBER_GAMES.find(g => g.id == sportId);
  
  if (!sport) {
    return new Response(JSON.stringify({ error: 'Sport not found', matches: [] }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const slugPath = sport.slug.startsWith('/') ? sport.slug : 
                   (sport.slug.includes('/') ? sport.slug : 'cyber-zone/' + sport.slug);
  const url = `https://22play88.com/live/${slugPath}`;
  
  try {
    const browser = await puppeteer.launch(context.env.BROWSER);
    const page = await browser.newPage();
    
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    
    let capturedData = null;

    page.on('response', async (response) => {
      const respUrl = response.url();
      if ((respUrl.includes('LiveFeed/Get1x2_VZip') || respUrl.includes('LiveFeed/GetLiveGames')) && !capturedData) {
        try {
          capturedData = await response.json();
        } catch (e) { }
      }
    });

    // Go to the page and wait for content to load
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    
    // Wait for data interception
    let waitCount = 0;
    while (!capturedData && waitCount < 15) {
      await new Promise(r => setTimeout(r, 1000));
      waitCount++;
    }
    
    let parsedMatches = [];
    if (capturedData) {
       parsedMatches = parseMatches(capturedData, sportId);
    }

    // Fallback if no JSON captured: scan HTML
    if (parsedMatches.length === 0) {
      const allIds = await page.evaluate(() => {
        const html = document.documentElement.innerHTML;
        const xgameRegex = /xgame\d?_\d+/g;
        const gameRegex = /game_\d+/g;
        return [...new Set([...(html.match(xgameRegex) || []), ...(html.match(gameRegex) || [])])];
      });

      parsedMatches = allIds.map((vid, i) => ({
        id: vid.split('_')[1] || vid,
        name: `${sport.name} - Match ${i+1}`,
        videoId: vid,
        sportId: parseInt(sportId)
      }));
    }

    await browser.close();

    return new Response(JSON.stringify({ 
      matches: parsedMatches, 
      source: capturedData ? 'puppeteer-intercept' : 'puppeteer-scrape' 
    }), {
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message, matches: [] }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
