/** The layouts being compared. The chosen one is `data-format` on <html>. */
export const FORMATS = [
  { id: 'dock', name: 'Dock' },
  { id: 'workbench', name: 'Workbench' },
  { id: 'handbook', name: 'Handbook' },
  { id: 'current', name: 'Current' },
] as const;

export type FormatId = (typeof FORMATS)[number]['id'];

export const FORMAT_KEY = 'docs-format';
export const FORMAT_EVENT = 'docs:format';

/** `?format=` wins, so a link always opens the format it names. */
export const SET_FORMAT = `(function(){var all=${JSON.stringify(
  FORMATS.map(({ id }) => id),
)},f=new URLSearchParams(location.search).get('format');try{if(all.indexOf(f)<0)f=localStorage.getItem('${FORMAT_KEY}');else localStorage.setItem('${FORMAT_KEY}',f)}catch(e){}document.documentElement.dataset.format=all.indexOf(f)<0?'dock':f})()`;
