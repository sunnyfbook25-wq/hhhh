export async function onRequest(context) {
  const { searchParams } = new URL(context.request.url);
  const url = searchParams.get('url');

  if (!url) {
    return new Response(JSON.stringify({ error: 'url required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Origin': 'https://22play88.com',
        'Referer': 'https://22play88.com/'
      }
    });

    const contentType = response.headers.get('content-type');
    const newHeaders = new Headers(response.headers);
    newHeaders.set('Access-Control-Allow-Origin', '*');

    if (url.includes('.m3u8')) {
      let text = await response.text();
      const baseUrl = url.substring(0, url.lastIndexOf('/') + 1);
      
      // Rewrite .ts segments
      text = text.replace(/^(?!#)(.+\.ts.*)$/gm, (match) => {
        const fullUrl = match.startsWith('http') ? match : baseUrl + match;
        return '/api/proxy?url=' + encodeURIComponent(fullUrl);
      });
      
      // Rewrite sub-playlists
      text = text.replace(/^(?!#)(.+\.m3u8.*)$/gm, (match) => {
        const fullUrl = match.startsWith('http') ? match : baseUrl + match;
        return '/api/proxy?url=' + encodeURIComponent(fullUrl);
      });

      return new Response(text, {
        headers: {
          'Content-Type': 'application/vnd.apple.mpegurl',
          'Access-Control-Allow-Origin': '*'
        }
      });
    } else {
      // For .ts segments or other assets, pipe the body directly
      return new Response(response.body, {
        status: response.status,
        headers: newHeaders
      });
    }
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
