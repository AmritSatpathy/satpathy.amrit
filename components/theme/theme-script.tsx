/**
 * Inline script injected into <head> before paint to apply the stored (or
 * system) theme synchronously. This prevents a flash of the wrong theme on
 * first load. Kept tiny and dependency-free on purpose.
 */

const script = `(function(){try{
  var k='theme';
  var s=localStorage.getItem(k);
  var m=window.matchMedia('(prefers-color-scheme: dark)').matches;
  var dark = s==='dark' || (s==='system'||!s) && m;
  var el=document.documentElement;
  el.classList.toggle('dark', dark);
  el.style.colorScheme = dark ? 'dark' : 'light';
}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
