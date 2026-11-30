// 教學動畫目錄：網站和 Notion 同步共用這一份規則。
// 瀏覽器只讀 config/videos.json，不連 Notion，也不讀任何密鑰。
// 頁內播放只用官方嵌入（youtube-nocookie.com），而且網址不含 autoplay。
(function (root) {
  const STUDENTS = { 女兒: 'daughter', 兒子: 'son' };
  const LEVELS = ['小一', '小二', '小三', '小四', '小五', '小六', '中一', '中二', '中三', '中四', '中五', '中六'];
  const SUBJECTS = ['中文', '英文', '數學', '常識', '科學', '歷史', '地理'];
  const KINDS = ['教學動畫', '情景短片', '朗誦練習'];
  const VIDEO_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be']);
  const PLAYLIST_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
  const ID_RE = /^[A-Za-z0-9_-]{11}$/;
  const DEFAULT_DATABASE_ID = '4284d146-e57f-8198-94ce-d04ea0312e75';
  // 不加入 autoplay：沒有這項許可，嵌入頁也不能自行開聲。
  const EMBED_ALLOW = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rank = (list, value) => {
    const i = list.indexOf(value);
    return i === -1 ? list.length : i;
  };

  function youtubeVideoId(raw) {
    let url;
    try { url = new URL(String(raw || '').trim()); } catch { return ''; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    const host = url.hostname.toLowerCase();
    if (!VIDEO_HOSTS.has(host)) return '';
    let id = '';
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (url.pathname === '/watch' || url.pathname === '/watch/') id = url.searchParams.get('v') || '';
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})\/?$/);
      id = m ? m[1] : '';
    }
    return ID_RE.test(id) ? id : '';
  }

  function embedUrl(id) {
    return ID_RE.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` : '';
  }
  function watchUrl(id) {
    return ID_RE.test(id || '') ? `https://www.youtube.com/watch?v=${id}` : '';
  }

  function officialPlaylist(raw) {
    let url;
    try { url = new URL(String(raw || '').trim()); } catch { return ''; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (!PLAYLIST_HOSTS.has(url.hostname.toLowerCase())) return '';
    const list = url.searchParams.get('list') || '';
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(list)) return '';
    if (url.pathname !== '/playlist' && !url.searchParams.has('list')) return '';
    return `https://www.youtube.com/playlist?list=${list}`;
  }

  function plain(parts) {
    return (parts || []).map((t) => t.plain_text || '').join('').trim();
  }

  // Notion 頁面 ID 是 32 位十六進位（可含連字號）。YouTube 影片 ID 只有 11 碼，而且可以含連字號，不能拿掉。
  function catalogId(raw, yt) {
    const text = String(raw || '').trim();
    const compact = text.replace(/-/g, '');
    if (/^[0-9a-f]{32}$/i.test(compact)) return compact.toLowerCase();
    return text || yt;
  }

  function itemFromParts(p) {
    const student = p?.student === 'daughter' || p?.student === 'son' ? p.student : STUDENTS[p?.student] || '';
    const yt = youtubeVideoId(p?.youtube);
    const title = String(p?.title || '').trim();
    if ((student !== 'daughter' && student !== 'son') || !yt || !title) return null;
    const item = {
      id: catalogId(p.id, yt),
      student,
      level: String(p.level || '').trim(),
      subject: String(p.subject || '').trim(),
      kind: String(p.kind || '').trim(),
      title,
      youtube: watchUrl(yt),
    };
    if (typeof p.order === 'number' && Number.isFinite(p.order)) item.order = p.order;
    const playlist = officialPlaylist(p.playlist);
    if (playlist) item.playlist = playlist;
    const note = String(p.note || '').trim().slice(0, 500);
    if (note) item.note = note;
    return item;
  }

  function fromNotionPage(page) {
    const pr = page?.properties || {};
    if (pr['上架']?.checkbox !== true) return null;
    return itemFromParts({
      id: page.id,
      student: pr['學生']?.select?.name || '',
      level: pr['程度']?.select?.name || '',
      subject: pr['科目']?.select?.name || '',
      kind: pr['片種']?.select?.name || '',
      title: plain(pr['影片標題']?.title),
      youtube: pr['YouTube 網址']?.url || '',
      playlist: pr['播放清單網址']?.url || '',
      order: pr['排序']?.number,
      note: plain(pr['備註']?.rich_text),
    });
  }

  function videosFor(videos, studentId) {
    if (studentId !== 'daughter' && studentId !== 'son') return [];
    return (Array.isArray(videos) ? videos : []).map(itemFromParts).filter((v) => v && v.student === studentId);
  }

  function sortVideos(list) {
    const cmpName = (listOrder, a, b) => {
      const d = rank(listOrder, a) - rank(listOrder, b);
      return d || String(a).localeCompare(String(b), 'zh-Hant');
    };
    return [...list].sort((a, b) => {
      const steps = [
        rank(['daughter', 'son'], a.student) - rank(['daughter', 'son'], b.student),
        cmpName(LEVELS, a.level, b.level),
        cmpName(SUBJECTS, a.subject, b.subject),
        cmpName(KINDS, a.kind, b.kind),
        (typeof a.order === 'number' ? 0 : 1) - (typeof b.order === 'number' ? 0 : 1),
        (a.order || 0) - (b.order || 0),
        String(a.title).localeCompare(String(b.title), 'zh-Hant'),
        String(a.id).localeCompare(String(b.id)),
      ];
      return steps.find((n) => n) || 0;
    });
  }

  function serializeCatalog(videos) {
    const clean = sortVideos((videos || []).map(itemFromParts).filter(Boolean));
    return JSON.stringify({ videos: clean }, null, 2) + '\n';
  }

  function sameVideos(a, b) {
    return serializeCatalog(a) === serializeCatalog(b);
  }

  // 讀到列卻一筆都無法播放時，不要用空目錄覆蓋網站（多半是欄位對不上）。
  // 真的沒有任何「上架」列時，才寫入空目錄。
  function decideWrite({ pagesFetched, accepted, previous }) {
    const fetched = pagesFetched || 0;
    const videos = (accepted || []).map(itemFromParts).filter(Boolean);
    if (fetched > 0 && videos.length === 0) {
      return { write: false, blocked: true, videos, reason: '讀到上架列，但沒有可以播放的影片，保留現有目錄。' };
    }
    if (sameVideos(previous || [], videos)) return { write: false, blocked: false, videos, reason: '目錄沒有變更。' };
    return { write: true, blocked: false, videos, reason: '目錄已更新。' };
  }

  function playlistOf(videos) {
    const lists = [...new Set(videos.map((v) => officialPlaylist(v.playlist)).filter(Boolean))];
    return lists.length === 1 ? lists[0] : '';
  }

  function showKind(kinds) {
    if (kinds.length !== 1) return true;
    return !!kinds[0].kind && kinds[0].kind !== '教學動畫';
  }

  function groupTree(list, subjects) {
    const iconFor = (name) => (subjects || []).find((s) => s.name === name)?.icon || '';
    const levels = [];
    const levelMap = new Map();
    for (const v of sortVideos(list)) {
      let level = levelMap.get(v.level);
      if (!level) {
        level = { level: v.level, subjects: [] };
        level.subjectMap = new Map();
        levelMap.set(v.level, level);
        levels.push(level);
      }
      let subject = level.subjectMap.get(v.subject);
      if (!subject) {
        subject = { subject: v.subject, icon: iconFor(v.subject), kinds: [] };
        subject.kindMap = new Map();
        level.subjectMap.set(v.subject, subject);
        level.subjects.push(subject);
      }
      let kind = subject.kindMap.get(v.kind);
      if (!kind) {
        kind = { kind: v.kind, videos: [] };
        subject.kindMap.set(v.kind, kind);
        subject.kinds.push(kind);
      }
      kind.videos.push(v);
    }
    return levels;
  }

  function rowHtml(v) {
    const watch = watchUrl(youtubeVideoId(v.youtube));
    const note = v.note ? `<p class="elh-video-note">${esc(v.note)}</p>` : '';
    return `<div class="elh-video-row">
      <button type="button" class="elh-video-pick" data-id="${esc(v.id)}" aria-pressed="false">${esc(v.title)}</button>
      <a class="elh-video-open" href="${esc(watch)}" target="_blank" rel="noopener noreferrer">在新分頁開啟</a>
    </div>${note}`;
  }

  function renderHtml(studentId, videos, subjects) {
    const mine = videosFor(videos, studentId);
    if (!mine.length) return '<h2>教學動畫</h2><p class="elh-empty">暫時沒有上架的教學動畫。</p>';
    const groups = groupTree(mine, subjects).map((level) => {
      const subjectsHtml = level.subjects.map((subject) => {
        const revealKind = showKind(subject.kinds);
        const label = [subject.icon, subject.subject || '其他'].filter(Boolean).join(' ');
        const kinds = subject.kinds.map((kind) => {
          const head = revealKind && kind.kind ? `<p class="elh-video-kind">${esc(kind.kind)}</p>` : '';
          const pl = playlistOf(kind.videos);
          const list = pl ? `<p><a class="elh-video-playlist" href="${esc(pl)}" target="_blank" rel="noopener noreferrer">播放清單</a></p>` : '';
          return `${head}${list}${kind.videos.map(rowHtml).join('')}`;
        }).join('');
        return `<div class="elh-video-subject"><h4>${esc(label)}</h4>${kinds}</div>`;
      }).join('');
      return `<div class="elh-video-level"><h3>${esc(level.level || '其他')}</h3>${subjectsHtml}</div>`;
    }).join('');
    return `<h2>教學動畫</h2>
      <p class="elh-video-hint">點一部影片，就可以在這裡看。也可以按「在新分頁開啟」。</p>
      <div class="elh-videos">
        <div class="elh-video-stage">
          <div class="elh-video-frame"><p class="elh-video-placeholder">選一部影片後，會在這裡播放。</p></div>
          <p class="elh-video-now" hidden></p>
        </div>
        <div class="elh-video-groups">${groups}</div>
      </div>`;
  }

  function showPlayerError(frame) {
    const iframe = frame.querySelector('iframe');
    if (iframe) {
      iframe.removeAttribute('src');
      iframe.hidden = true;
    }
    const placeholder = frame.querySelector('.elh-video-placeholder');
    if (placeholder) placeholder.hidden = true;
    let fallback = frame.querySelector('.elh-video-fallback');
    if (!fallback) {
      fallback = document.createElement('p');
      fallback.className = 'elh-video-fallback';
      fallback.textContent = '這部影片暫時未能在頁內播放。請用「在新分頁開啟」觀看，其他影片仍可選擇。';
      frame.appendChild(fallback);
    }
    fallback.hidden = false;
  }

  function play(root, btn, video) {
    const frame = root.querySelector('.elh-video-frame');
    const layout = root.querySelector('.elh-videos');
    const now = root.querySelector('.elh-video-now');
    const src = embedUrl(youtubeVideoId(video?.youtube));
    if (!frame || !src) {
      if (frame) showPlayerError(frame);
      return;
    }
    let iframe = frame.querySelector('iframe');
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.setAttribute('allow', EMBED_ALLOW);
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.addEventListener('error', () => showPlayerError(frame));
      frame.appendChild(iframe);
    }
    const placeholder = frame.querySelector('.elh-video-placeholder');
    const fallback = frame.querySelector('.elh-video-fallback');
    if (placeholder) placeholder.hidden = true;
    if (fallback) fallback.hidden = true;
    iframe.hidden = false;
    iframe.title = video.title || '教學動畫';
    if (iframe.getAttribute('src') !== src) iframe.setAttribute('src', src);
    if (now) {
      now.hidden = false;
      now.textContent = video.title || '';
    }
    if (layout) layout.classList.add('has-video');
    root.querySelectorAll('.elh-video-pick').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (window.matchMedia('(max-width: 640px)').matches) {
      const stage = root.querySelector('.elh-video-stage');
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      stage?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function bind(root, mine) {
    const byId = new Map(mine.map((v) => [String(v.id), v]));
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('.elh-video-pick');
      if (!btn || !root.contains(btn)) return;
      try { play(root, btn, byId.get(btn.getAttribute('data-id'))); }
      catch { const frame = root.querySelector('.elh-video-frame'); if (frame) showPlayerError(frame); }
    });
  }

  function mount(el, studentId, opts) {
    if (!el) return Promise.resolve();
    const fail = () => {
      el.innerHTML = '<h2>教學動畫</h2><p class="elh-empty">教學動畫暫時未能載入，其他學習功能仍可使用。</p>';
    };
    return fetch('config/videos.json', { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }).then((data) => {
      const videos = Array.isArray(data?.videos) ? data.videos : [];
      el.innerHTML = renderHtml(studentId, videos, opts?.subjects || []);
      try { bind(el, videosFor(videos, studentId)); } catch { /* 清單上的連結仍然可以開新分頁 */ }
    }).catch(fail);
  }

  function resolveDatabaseId(raw) {
    const source = String(raw || '').trim() || DEFAULT_DATABASE_ID;
    const hex = source.replace(/-/g, '').toLowerCase();
    if (!/^[0-9a-f]{32}$/.test(hex)) return '';
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function groupSummary(videos) {
    const counts = new Map();
    for (const v of sortVideos(videos)) {
      const who = v.student === 'daughter' ? '女兒' : '兒子';
      const key = `${who}／${v.level || '未分程度'}／${v.subject || '未分科目'}／${v.kind || '未分片種'}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return [...counts.entries()].map(([k, n]) => `${k}：${n}`).join('；');
  }

  const api = {
    STUDENTS, LEVELS, SUBJECTS, KINDS, DEFAULT_DATABASE_ID, EMBED_ALLOW,
    youtubeVideoId, embedUrl, watchUrl, officialPlaylist, itemFromParts, fromNotionPage,
    videosFor, sortVideos, serializeCatalog, sameVideos, decideWrite, showKind, groupTree,
    renderHtml, mount, resolveDatabaseId, groupSummary,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ELH_VIDEOS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
