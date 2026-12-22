// Public ingestion token for the spaetierei EU project. No management credentials.
const token = 'phc_oPAufJdy477nMXeSwDxTtz2AhS8vm9Rb9bDTSjTPtPtz';
const site = 'https://spaetierei.github.io/spaetierei/';
const page = location.origin + location.pathname;
const enabled =
  import.meta.env.PROD &&
  (page === site || page === site + 'poel/') &&
  navigator.doNotTrack !== '1' &&
  !('globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true);

function traffic() {
  const ref = document.referrer ? new URL(document.referrer) : null;
  const external = ref && ref.origin !== location.origin ? ref : null;
  const params = new URLSearchParams(location.search);
  const tags: Record<string, string> = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const value =
      params.get(key) ?? (ref?.origin === location.origin ? ref.searchParams.get(key) : null);
    if (value !== null && /^[\w.-]{1,64}$/u.test(value)) {
      tags[key] = value;
    }
  }
  return {
    ...tags,
    $referrer: external?.origin ?? '$direct',
    $referring_domain: external?.hostname ?? '$direct',
    $current_url: page,
    $host: location.hostname,
    // PostHog drops cookieless events without this property, even with a User-Agent header.
    $raw_user_agent: navigator.userAgent,
    $pathname: location.pathname,
    $cookieless_mode: true,
    $process_person_profile: false,
  };
}

const seen = new Set<string>();
type Design = { animal: string; pattern: string };
type Action = 'poel_opened' | 'poel_link_copied' | 'poel_3mf_downloaded';

function capture(event: string, properties: Record<string, string | undefined>) {
  // Never block navigation, copying or printing on a third-party request.
  void fetch('https://eu.i.posthog.com/i/v0/e/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
    body: JSON.stringify({
      api_key: token,
      distinct_id: '$posthog_cookieless',
      event,
      properties: { ...traffic(), ...properties },
    }),
  }).catch(() => {
    /* Ad blockers and offline use are expected. */
  });
}

// Count each animal once per document. Repeated copies or exports of the same
// animal and pattern don't inflate the launch funnel.
export function track(
  event: Action,
  { animal, pattern }: Design,
  source?: 'library' | 'link' | 'gallery' | 'picker',
) {
  if (!enabled) {
    return;
  }
  const key = event + ':' + animal + (event === 'poel_opened' ? '' : ':' + pattern);
  if (!seen.has(key)) {
    seen.add(key);
    capture(event, { animal, pattern, source });
  }
}

export function trackPostcard(
  { animal, pattern }: Design,
  method: 'share_file' | 'share_link' | 'download_png',
  format: 'square' | 'story',
) {
  if (enabled && !seen.has(method)) {
    seen.add(method);
    capture('poel_postcard_action', { animal, pattern, method, format });
  }
}

if (enabled) {
  capture('$pageview', {
    entry: page === site ? 'workshop' : location.hash ? 'design' : 'gallery',
  });
}
