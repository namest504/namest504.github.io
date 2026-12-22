// This demo never reads or updates another site's records.
const demoStore = (() => {
  const key = 'portfolio:field:1';
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => entities[c]);
  const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const read = () => JSON.parse(localStorage.getItem(key));
  const write = (data) => localStorage.setItem(key, JSON.stringify(data));
  const image = (value) =>
    /^(?:(?:office|terrace|tower|house|facade|coast|photos\/(?:[5-9]|1[0-6]))\.webp|banners\/(?:banner|comparison|popup)-\d+\.svg|data:image\/(?:jpeg|png|webp);base64,[\w+/=]+)$/.test(
      value,
    )
      ? value
      : '';
  const attachment = (value) =>
    /^data:(?:application\/pdf|text\/plain);base64,[\w+/=]+$/.test(value) ? value : image(value);
  const link = (value) => (/^\?view=[a-z0-9/-]+(?:&[a-zA-Z_]+=[\w.%+-]+)*$/.test(value) ? value : '');
  return { key, read, write, esc, today, image, attachment, link };
})();
