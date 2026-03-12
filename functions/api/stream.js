import puppeteer from '@cloudflare/puppeteer';

export async function onRequest(context) {
  if (context.request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const { videoId } = await context.request.json();
    if (!videoId) {
      return new Response(JSON.stringify({ error: 'videoId is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const browser = await puppeteer.launch(context.env.BROWSER);
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    
    // Go to origin to get cookies
    await page.goto('https://22play88.com', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    
    // Execute fetch inside browser context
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
    
    return new Response(JSON.stringify(data), {
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
