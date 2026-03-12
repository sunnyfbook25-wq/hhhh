const puppeteer = require('puppeteer');

async function test() {
  const browser = await puppeteer.launch({ headless: "new", args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  
  let capturedData = null;

  // Intercept network requests and look for the JSON API response
  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('LiveFeed/Get1x2_VZip') || url.includes('LiveFeed/GetLiveGames')) {
      try {
        capturedData = await response.json();
        console.log("Intercepted match data from:", url);
      } catch (e) {
        // ignore JSON parsing errors
      }
    }
  });

  console.log("Navigating...");
  try {
    await page.goto('https://22play88.com/live/mortal-kombat', { waitUntil: 'domcontentloaded', timeout: 15000 });
  } catch (e) { }
  
  console.log("Wait for 5 seconds for network requests to finish...");
  let waitCount = 0;
  while (!capturedData && waitCount < 10) {
    await new Promise(r => setTimeout(r, 1000));
    waitCount++;
  }
  
  if (capturedData) {
    console.log("Successfully captured data! Keys:", Object.keys(capturedData));
    require('fs').writeFileSync('matches.json', JSON.stringify(capturedData, null, 2));
    console.log("Saved to matches.json");
  } else {
    console.log("Failed to intercept match data.");
  }
  
  await browser.close();
}

test();
