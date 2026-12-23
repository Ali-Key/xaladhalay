import { useEffect } from 'react';

interface RouteSeoProps {
  title: string;
  description?: string;
  canonicalPath?: string;
  noIndex?: boolean;
}

function setMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

const DEFAULT_DESCRIPTION =
  'Xaladhalay Institute of Peace Studies and Reconciliation in Mogadishu, Somalia advances research, dialogue, peacebuilding, and education.';

export function RouteSeo({ title, description, canonicalPath, noIndex = false }: RouteSeoProps) {
  useEffect(() => {
    document.title = title;
    setMeta('meta[name="robots"]', 'name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    const effectiveDescription = description?.trim() || DEFAULT_DESCRIPTION;
    setMeta('meta[name="description"]', 'name', 'description', effectiveDescription);
    setMeta('meta[property="og:description"]', 'property', 'og:description', effectiveDescription);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', effectiveDescription);

    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);

    const path = canonicalPath ?? window.location.pathname;
    const url = `https://xaladhalay.so${path.startsWith('/') ? path : `/${path}`}`;
    setMeta('meta[property="og:url"]', 'property', 'og:url', url);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', url);
  }, [title, description, canonicalPath, noIndex]);

  return null;
}
