const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

function normalizeUrl(urlStr: string): string {
  const trimmed = urlStr.trim();
  if (!trimmed) return trimmed;
  return /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
}

function isLocalUrl(urlStr: string): boolean {
  try {
    const normalized = normalizeUrl(urlStr);
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.lan') ||
      host.endsWith('.home') ||
      /^10\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^192\.168\./.test(host)
    );
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { urls } = await req.json();

    if (!urls || !Array.isArray(urls)) {
      return new Response(
        JSON.stringify({ error: 'urls array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const results = await Promise.all(
      urls.map(async (entry: { id: string; url: string }) => {
        const normalizedUrl = normalizeUrl(entry.url);

        if (isLocalUrl(normalizedUrl)) {
          return {
            id: entry.id,
            status: 'local_unreachable',
            checkedUrl: normalizedUrl,
            error: 'URL local não pode ser verificada do servidor cloud',
          };
        }

        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 5000);

          const res = await fetch(normalizedUrl, {
            method: 'HEAD',
            signal: controller.signal,
            redirect: 'follow',
          });
          clearTimeout(timeout);

          const status = res.ok ? 'online' : (res.status >= 500 ? 'maintenance' : 'online');
          return { id: entry.id, status, statusCode: res.status, checkedUrl: normalizedUrl };
        } catch (err) {
          const message = err instanceof Error ? err.message : '';
          return { id: entry.id, status: 'offline', checkedUrl: normalizedUrl, error: message };
        }
      })
    );

    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});