/* Keep each command's original event handler when moving it into a drawer. */
(() => {
  const byId = id => document.getElementById(id);

  function bindDrawer(opener, drawer, actions) {
    opener.setAttribute('aria-expanded', 'false');
    opener.addEventListener('click', () => {
      if (drawer.open) return;
      drawer.showModal();
      opener.setAttribute('aria-expanded', 'true');
      drawer.querySelector('.folio-close').focus({preventScroll:true});
    });
    drawer.addEventListener('close', () => opener.setAttribute('aria-expanded', 'false'));
    drawer.addEventListener('keydown', event => {
      if (event.key === 'Escape') event.stopPropagation();
    });
    drawer.addEventListener('click', event => {
      if (event.target.closest('.folio-close,' + actions)) {
        drawer.close();
        return;
      }
      if (event.target !== drawer) return;
      const rect = drawer.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) drawer.close();
    }, true);
  }

  bindDrawer(byId('hallModesOpen'), byId('hallModes'), '.mode-options button');
  bindDrawer(byId('rosterOpen'), byId('poetRoster'), '[data-poet]');
  if (document.body.classList.contains('first-lesson')) return;

  const tools = document.querySelector('.table-view-tools');
  const opener = document.createElement('button');
  opener.id = 'deskToolsOpen';
  opener.type = 'button';
  opener.textContent = '牌桌工具';
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.setAttribute('aria-controls', 'deskTools');
  tools.append(opener);
  const drawer = document.createElement('dialog');
  drawer.id = 'deskTools';
  drawer.className = 'folio-drawer';
  drawer.setAttribute('aria-labelledby', 'deskToolsTitle');
  drawer.innerHTML = '<header><h2 id="deskToolsTitle">牌桌工具</h2><button class="folio-close" type="button" aria-label="关闭牌桌工具">×</button></header><section class="desk-hand-tools"><h3>手牌与战报</h3></section><section class="desk-view-tools"><h3>显示与规则</h3></section>';
  byId('page-battle').append(drawer);
  drawer.querySelector('.desk-hand-tools').append(byId('tableSort'), byId('tableInspectSelected'), byId('tableLogButton'));
  byId('tableHelp').textContent = '操作说明';
  drawer.querySelector('.desk-view-tools').append(byId('tableQuality').closest('label'), byId('table2D'), byId('tableCardBacks'), byId('tableHelp'));
  bindDrawer(opener, drawer, 'section button');
})();
