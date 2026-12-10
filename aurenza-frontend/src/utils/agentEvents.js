export const ATELIER_AGENT_EVENT = 'aurenza:open-agent';

export function openAtelierAgent(detail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ATELIER_AGENT_EVENT, { detail }));
}
