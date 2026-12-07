'use strict';
(() => {
  const query = new URLSearchParams(location.search);
  const allowed = new Set(['blackstone_buy','blackstone_sell','blackstone_property_management']);
  if (query.get('utm_source') !== 'facebook' || query.get('utm_medium') !== 'social') return;
  for (const link of document.querySelectorAll('a[data-campaign]')) {
    const campaign = link.dataset.campaign;
    if (!allowed.has(campaign) || query.get('utm_campaign') !== campaign) continue;
    const target = new URL(link.href);
    target.searchParams.set('utm_source','facebook');
    target.searchParams.set('utm_medium','social');
    target.searchParams.set('utm_campaign',campaign);
    link.href = target.href;
  }
})();
