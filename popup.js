(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const searchInput = $('#searchInput');
  const dateFrom = $('#dateFrom');
  const dateTo = $('#dateTo');
  const viewMode = $('#viewMode');
  const content = $('#content');
  const resultCount = $('#resultCount');
  const domainCount = $('#domainCount');
  const exportBtn = $('#exportBtn');
  const clearBtn = $('#clearBtn');

  let allItems = [];
  let debounceTimer;

  // Set default date range (last 7 days)
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  dateTo.value = formatDateInput(today);
  dateFrom.value = formatDateInput(weekAgo);

  function formatDateInput(d) {
    return d.toISOString().split('T')[0];
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const now = new Date();
    const diff = now - d;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const daysDiff = Math.floor(diff / 86400000);
    if (daysDiff === 1) return 'Yesterday ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (daysDiff < 7) return d.toLocaleDateString([], { weekday: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateGroup(ts) {
    const d = new Date(ts);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const itemDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = today - itemDate;
    const days = Math.floor(diff / 86400000);

    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return d.toLocaleDateString([], { weekday: 'long' });
    return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  }

  function getDomain(url) {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return url;
    }
  }

  function getFaviconUrl(url) {
    try {
      const u = new URL(url);
      return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=32`;
    } catch {
      return null;
    }
  }

  function getInitial(url) {
    const domain = getDomain(url);
    return domain.charAt(0).toUpperCase();
  }

  async function searchHistory() {
    const query = searchInput.value.trim();
    const startDate = dateFrom.value ? new Date(dateFrom.value).getTime() : 0;
    const endDate = dateTo.value ? new Date(dateTo.value + 'T23:59:59').getTime() : Date.now();

    return new Promise((resolve) => {
      chrome.history.search({
        text: query,
        startTime: startDate,
        endTime: endDate,
        maxResults: 2000
      }, (results) => {
        allItems = results.filter(r => r.url && !r.url.startsWith('chrome://') && !r.url.startsWith('chrome-extension://'));
        allItems.sort((a, b) => b.lastVisitTime - a.lastVisitTime);
        resolve(allItems);
      });
    });
  }

  function updateStats(items) {
    const domains = new Set(items.map(i => getDomain(i.url)));
    resultCount.textContent = `${items.length} page${items.length !== 1 ? 's' : ''}`;
    domainCount.textContent = `${domains.size} domain${domains.size !== 1 ? 's' : ''}`;
  }

  function renderList(items) {
    if (items.length === 0) {
      content.innerHTML = `
        <div class="no-results">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <span>No history found</span>
        </div>`;
      return;
    }

    const frag = document.createDocumentFragment();

    items.slice(0, 200).forEach(item => {
      const el = document.createElement('div');
      el.className = 'history-item';
      const faviconUrl = getFaviconUrl(item.url);
      const initial = getInitial(item.url);
      const visits = item.visitCount || 0;

      el.innerHTML = `
        <div class="favicon">
          ${faviconUrl ? `<img src="${faviconUrl}" onerror="this.parentElement.textContent='${initial}'">` : initial}
        </div>
        <div class="item-info">
          <div class="item-title">${escapeHtml(item.title || 'Untitled')}</div>
          <div class="item-url">${escapeHtml(getDomain(item.url))}</div>
          <div class="item-meta">
            <span class="item-time">${formatTime(item.lastVisitTime)}</span>
            ${visits > 1 ? `<span class="item-visits">${visits} visits</span>` : ''}
          </div>
        </div>`;

      el.addEventListener('click', () => {
        chrome.tabs.create({ url: item.url });
      });

      frag.appendChild(el);
    });

    content.innerHTML = '';
    content.appendChild(frag);

    if (items.length > 200) {
      const more = document.createElement('div');
      more.className = 'no-results';
      more.innerHTML = `<span style="font-size:11px">Showing 200 of ${items.length} results. Narrow your search.</span>`;
      content.appendChild(more);
    }
  }

  function renderDomains(items) {
    const domainMap = {};
    items.forEach(item => {
      const d = getDomain(item.url);
      if (!domainMap[d]) domainMap[d] = { count: 0, totalVisits: 0, favicon: getFaviconUrl(item.url), initial: getInitial(item.url) };
      domainMap[d].count++;
      domainMap[d].totalVisits += (item.visitCount || 1);
    });

    const sorted = Object.entries(domainMap).sort((a, b) => b[1].totalVisits - a[1].totalVisits);
    const maxVisits = sorted.length ? sorted[0][1].totalVisits : 1;

    if (sorted.length === 0) {
      content.innerHTML = '<div class="no-results"><span>No domains found</span></div>';
      return;
    }

    const frag = document.createDocumentFragment();

    sorted.slice(0, 50).forEach(([domain, data]) => {
      const el = document.createElement('div');
      el.className = 'domain-card';
      const pct = (data.totalVisits / maxVisits * 100).toFixed(0);

      el.innerHTML = `
        <div class="domain-header">
          <div class="domain-name">
            <div class="favicon" style="width:16px;height:16px;font-size:8px">
              ${data.favicon ? `<img src="${data.favicon}" style="width:12px;height:12px" onerror="this.parentElement.textContent='${data.initial}'">` : data.initial}
            </div>
            ${escapeHtml(domain)}
          </div>
          <span class="domain-count">${data.totalVisits} visits · ${data.count} pages</span>
        </div>
        <div class="domain-bar"><div class="domain-bar-fill" style="width:${pct}%"></div></div>`;

      el.addEventListener('click', () => {
        searchInput.value = domain;
        triggerSearch();
      });

      frag.appendChild(el);
    });

    content.innerHTML = '';
    content.appendChild(frag);
  }

  function renderTimeline(items) {
    if (items.length === 0) {
      content.innerHTML = '<div class="no-results"><span>No history found</span></div>';
      return;
    }

    const groups = {};
    items.forEach(item => {
      const dateKey = formatDateGroup(item.lastVisitTime);
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(item);
    });

    const frag = document.createDocumentFragment();

    Object.entries(groups).forEach(([date, groupItems]) => {
      const group = document.createElement('div');
      group.className = 'timeline-group';

      const dateEl = document.createElement('div');
      dateEl.className = 'timeline-date';
      dateEl.textContent = `${date} (${groupItems.length})`;
      group.appendChild(dateEl);

      groupItems.slice(0, 50).forEach(item => {
        const el = document.createElement('div');
        el.className = 'timeline-item';
        const d = new Date(item.lastVisitTime);
        el.innerHTML = `
          <span class="timeline-time">${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          <span class="timeline-title" title="${escapeHtml(item.url)}">${escapeHtml(item.title || getDomain(item.url))}</span>`;

        el.querySelector('.timeline-title').addEventListener('click', () => {
          chrome.tabs.create({ url: item.url });
        });

        group.appendChild(el);
      });

      frag.appendChild(group);
    });

    content.innerHTML = '';
    content.appendChild(frag);
  }

  function render(items) {
    updateStats(items);
    const mode = viewMode.value;
    if (mode === 'domains') renderDomains(items);
    else if (mode === 'timeline') renderTimeline(items);
    else renderList(items);
  }

  async function triggerSearch() {
    content.innerHTML = '<div class="loading">Searching...</div>';
    const items = await searchHistory();
    render(items);
  }

  function debounceSearch() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(triggerSearch, 250);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // Export
  exportBtn.addEventListener('click', () => {
    if (allItems.length === 0) return;

    const csv = ['Title,URL,Last Visit,Visit Count,Domain'];
    allItems.forEach(item => {
      const d = new Date(item.lastVisitTime).toISOString();
      csv.push(`"${(item.title || '').replace(/"/g, '""')}","${item.url}","${d}",${item.visitCount || 0},"${getDomain(item.url)}"`);
    });

    const blob = new Blob([csv.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `history-export-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    showToast(`Exported ${allItems.length} entries`);
  });

  // Clear filters
  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    dateFrom.value = formatDateInput(weekAgo);
    dateTo.value = formatDateInput(today);
    viewMode.value = 'list';
    triggerSearch();
  });

  function showToast(msg) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  }

  // Event listeners
  searchInput.addEventListener('input', debounceSearch);
  dateFrom.addEventListener('change', triggerSearch);
  dateTo.addEventListener('change', triggerSearch);
  viewMode.addEventListener('change', () => render(allItems));

  // Keyboard shortcut
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (searchInput.value) {
        searchInput.value = '';
        triggerSearch();
      }
    }
  });

  // Initial load
  triggerSearch();
})();
