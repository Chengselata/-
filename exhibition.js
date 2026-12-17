(() => {
  const {rooms} = window.catalog;
  const chapters = [
    {work:1, companion:2, concept:'各自生活', line:'先看见一只鸟自己的生活。'},
    {work:5, companion:3, concept:'隔空观看', line:'鸟一旦起飞，目光就开始追随。'},
    {work:13, companion:12, concept:'靠近与约束', line:'当鸟来到手边，亲近也带来了约束。'},
    {work:28, companion:25, concept:'把形象留下', line:'鸟会离开，纹样留下。'},
    {work:32, companion:33, concept:'共用一副身体', line:'若人与鸟共用一副身体，会看见什么？'},
    {work:40, companion:38, concept:'重新离去', line:'群鸟再次聚集，也准备再次离开。'}
  ];
  const lookup = new Map(rooms.flatMap(room => room.works.map(work => [work.n, work])));
  const get = id => document.getElementById(id);
  function make(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  }
  function picture(work, loading) {
    const img = make('img');
    img.src = work.image || work.thumb;
    img.alt = work.title;
    img.loading = loading;
    img.decoding = 'async';
    return img;
  }
  for (const [i, chapter] of chapters.entries()) {
    const room = rooms[i];
    const cover = make('div', 'room-spotlight');
    const copy = make('div', 'spotlight-copy');
    copy.append(make('h3', 'spotlight-concept', chapter.concept), make('p', 'spotlight-line', chapter.line));
    const pair = make('div', 'spotlight-art');
    for (const [offset, number] of [chapter.work, chapter.companion].entries()) {
      const work = lookup.get(number);
      const figure = make('a', offset ? 'spotlight-secondary' : 'spotlight-primary');
      figure.href = '#work-' + number;
      figure.append(picture(work, 'lazy'), make('span', '', work.title));
      pair.append(figure);
    }
    cover.append(copy, pair);
    get('hall-' + room.n).querySelector('.room-head').after(cover);
  }

})();
