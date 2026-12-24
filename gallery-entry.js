const panel = document.getElementById('walkthrough');
const error = document.getElementById('gallery-error');
let gallery;
let entry;
let active = false;
async function openGallery(link) {
  if (active) return;
  active = true;
  entry = link;
  panel.hidden = false;
  document.body.classList.add('gallery-open');
  for (const section of [document.querySelector('.mast'), document.querySelector('main'), document.querySelector('body > footer')]) section.inert = true;
  document.getElementById('leave-gallery').focus();
  try {
    const module = await import('./gallery.js?v=prologue-wall-poster');
    gallery ||= module.createGallery();
    if (active) gallery.start();
  } catch (failure) {
    console.error(failure);
    error.textContent = '此浏览器暂时无法打开 3D 展厅，可以退出漫游继续浏览作品。';
    error.hidden = false;
  }
}
function closeGallery() {
  active = false;
  gallery?.stop();
  panel.hidden = true;
  document.body.classList.remove('gallery-open');
  for (const section of [document.querySelector('.mast'), document.querySelector('main'), document.querySelector('body > footer')]) section.inert = false;
  entry?.focus();
}
for (const link of document.querySelectorAll('[data-walk]')) {
  link.addEventListener('click', event => {
    event.preventDefault();
    openGallery(link);
  });
}
document.getElementById('leave-gallery').addEventListener('click', closeGallery);
window.addEventListener('keydown', event => {
  if (active && event.key === 'Escape' && !document.querySelector('dialog[open]') && !event.defaultPrevented) closeGallery();
});
