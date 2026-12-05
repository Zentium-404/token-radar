(() => {
  'use strict';
  const SEALED_WATCHLIST = ['armitage-by-wintermute','axis','b14g','bittensor-dtao','clearstar','curvance','doppler-finance','ember','firelight','galaxy-curation','gami-labs','gauntlet','hive-protocol','hyperithm','infinifi','k3-capital','keyrock','lagoon','lightning-network','lofty','mezo-earn','noble','nonce-capital','onre','opentrade','plume-vaults','r25','reti-pooling','rockawayx','saturn','steakhouse-financial','symbiotic','tori-finance','tulipa-capital','tydro','upshift','usdd','valos','veda','yuzu-money'];
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const finite = n => typeof n === 'number' && Number.isFinite(n);
  const usd = n => {
    if (!finite(n)) return '—';
    const a = Math.abs(n);
    const [divisor, suffix, digits] = a >= 1e9 ? [1e9,'B',2] : a >= 1e6 ? [1e6,'M',2] : a >= 1e3 ? [1e3,'K',a % 1000 === 0 ? 0 : 1] : [1,'',0];
    return '$' + (n / divisor).toFixed(digits) + suffix;
  };
  const mult = n => finite(n) ? n.toFixed(2) + '×' : '—';
  const age = n => !finite(n) ? '—' : n < 90 ? Math.round(n) + 'd' : Math.round(n / 30.4375) + 'mo';
  const change = n => !finite(n) ? '<span class="change-null">—</span>' : `<span class="change-${n >= 0 ? 'up' : 'down'}"><span class="change-arrow">${n > 0 ? '↗' : n < 0 ? '↘' : '→'}</span> ${Math.abs(n).toFixed(1)}%</span>`;
  const confidence = c => ['high','medium','low'].includes(c) ? `<span class="confidence-label ${c}"><i class="confidence-dot"></i>${c}</span>` : '<span class="change-null">—</span>';
  const colors = [['#1b3038','#96cdd7'],['#28253b','#bdb2ea'],['#28322e','#abc8b5'],['#332b27','#d6b69c'],['#222d40','#a5bbdf']];
  const avatar = r => {
    const hash = Array.from(r.slug || r.name).reduce((s,c) => s + c.charCodeAt(0), 0);
    const color = colors[hash % colors.length];
    const initials = r.name.split(/[\s-]+/).map(s => s[0]).slice(0,2).join('').toUpperCase();
    return `<span class="protocol-avatar" style="--avatar-bg:${color[0]};--avatar-color:${color[1]}" aria-hidden="true">${esc(initials)}</span>`;
  };
  function init(data) {
    const rows = Array.isArray(data.rows) ? data.rows : [];
    const live = Array.isArray(data.live) ? data.live : [];
    const watchSet = new Set(data.watchlist || SEALED_WATCHLIST);
    const watchRows = rows.filter(r => watchSet.has(r.slug));
    const watchCount = data.watchlist_size ?? watchSet.size;
    const coverage = watchCount ? Math.min(100, watchRows.length / watchCount * 100) : 0;
    const state = {view:'board', sort:'implied_value_usd', dir:-1, search:'', category:'', chain:'', confidence:'', quick:new Set(), selected:null};
    let readingHash = false;
    const quickNames = {watchlist:'watchlist',tvl:'high-tvl',young:'young'};
    function syncHash() {
      if (readingHash) return;
      const parts = ['search','category','chain','confidence'].filter(k => state[k]).map(k => '/' + (k === 'search' ? 'filter' : k) + '/' + encodeURIComponent(state[k]));
      if (state.search) parts[0] = '/filter/' + encodeURIComponent($('search').value);
      if (state.view === 'live') parts.unshift('/view/live');
      state.quick.forEach(k => parts.push('/quick/' + quickNames[k]));
      if (state.selected) parts.push('/detail/' + encodeURIComponent(state.selected));
      const hash = parts.length ? '#' + parts.join('+') : '';
      if (location.hash !== hash) history.replaceState(null,'',location.pathname + location.search + hash);
    }
    function readHash() {
      readingHash = true;
      const parts = location.hash.slice(1).split('+').map(p => {
        try { const m = p.match(/^\/(filter|category|chain|confidence|quick|detail|view)\/(.*)$/); return m ? [m[1],decodeURIComponent(m[2])] : []; } catch { return []; }
      });
      const slug = parts.find(p => p[0] === 'detail')?.[1];
      const view = parts.some(p => p[0] === 'view' && p[1] === 'live') || slug && !rows.some(r => r.slug === slug) && live.some(r => r.slug === slug) ? 'live' : 'board';
      if (state.view !== view) document.querySelector('[data-view="' + view + '"]').click();
      reset();
      for (const [key,value] of parts) {
        const k = key === 'filter' ? 'search' : key;
        if (['search','category','chain','confidence'].includes(k) && !$(k).disabled && (k === 'search' || [...$(k).options].some(o => o.value === value))) {
          $(k).value = value;
          state[k] = k === 'search' ? value.trim().toLowerCase() : $(k).value;
        }
        if (key === 'quick') { const q = Object.keys(quickNames).find(k => quickNames[k] === value); if (q && (view === 'board' || q === 'tvl')) state.quick.add(q); }
      }
      state.selected = null;
      if (slug) detail(slug);
      if (!state.selected && $('drawer').open) $('drawer').close();
      render();
      readingHash = false;
      syncHash();
    }
    const modelVersion = data.model_version || '2.0.0';
    const chainsOf = r => Array.isArray(r.chains) ? r.chains : [];
    const setText = (id, value) => { $(id).textContent = value; };
    setText('snapshot-date', data.as_of || 'Unavailable');
    $('snapshot-date').dateTime = data.as_of || '';
    setText('model-version', 'Model ' + modelVersion);
    setText('watchlist-count', watchRows.length);
    setText('kpi-value', usd(watchRows.reduce((s,r) => s + (r.implied_value_usd || 0),0)));
    setText('kpi-board', rows.length);
    setText('board-badge', rows.length);
    setText('live-badge', live.length);
    setText('kpi-coverage', coverage.toFixed(0) + '%');
    setText('coverage-caption', watchRows.length + ' of ' + watchCount + ' watched protocols included');
    $('coverage-bar').style.width = coverage + '%';
    const ages = rows.map(r => r.age_days).filter(finite).sort((a,b) => a-b);
    const mid = Math.floor(ages.length / 2);
    setText('kpi-age', ages.length ? age(ages.length % 2 ? ages[mid] : (ages[mid-1]+ages[mid])/2) : '—');
    setText('kpi-tvl', usd(rows.reduce((s,r) => s + (r.tvl_usd || 0),0)));
    setText('data-footer', `Data: sealed DefiLlama snapshot as of ${data.as_of || 'unknown'} · Model ${modelVersion} · Implied values are this dashboard's own estimates, not predictions of a token launch`);
    function options() {
      const source = state.view === 'board' ? rows : live;
      const fill = (id, values, label) => {
        $(id).innerHTML = `<option value="">${label}</option>` + [...new Set(values)].filter(Boolean).sort().map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
      };
      fill('category', source.map(r => r.category), 'All categories');
      fill('chain', source.flatMap(chainsOf), 'All chains');
    }
    function headers() {
      const isLive = state.view === 'live';
      const columns = [['rank','Rank','rank'],['name','Protocol','protocol'],['category','Category','category'],['chains','Chains','chains'],['tvl_usd','TVL','tvl num'],['change_7d','7d %','change num'],[isLive ? 'comparable_ratio' : 'age_days',isLive ? 'MC / TVL' : 'Age','age num'],[isLive ? 'mcap_usd' : 'implied_value_usd',isLive ? 'Market cap' : 'Implied value','value num'],['confidence','Confidence','confidence']];
      $('table-head').innerHTML = '<tr>' + columns.map(([key,label,cls]) => `<th scope="col" class="${cls}" aria-sort="${state.sort === key ? state.dir === 1 ? 'ascending' : 'descending' : 'none'}"><button data-sort="${key}">${label}<span class="sort-arrow" aria-hidden="true">${state.sort === key && state.dir === 1 ? '↑' : '↓'}</span></button></th>`).join('') + `<th scope="col" class="farm">${isLive ? 'Details' : 'Farm'}</th></tr>`;
    }
    function sortValue(r, key) {
      if (key === 'rank') return r.rank ?? live.indexOf(r) + 1;
      if (key === 'chains') return chainsOf(r).join(', ');
      if (key === 'confidence') return ({low:1,medium:2,high:3})[r.confidence] ?? null;
      if (key === 'comparable_ratio') return r.tvl_usd > 0 && finite(r.mcap_usd) ? r.mcap_usd / r.tvl_usd : null;
      return r[key] ?? null;
    }
    function render() {
      const isLive = state.view === 'live';
      const source = isLive ? live : rows;
      const filtered = source.filter(r => {
        const text = `${r.name} ${r.slug} ${r.category} ${chainsOf(r).join(' ')}`.toLowerCase();
        return (!state.search || text.includes(state.search)) && (!state.category || r.category === state.category) && (!state.chain || chainsOf(r).includes(state.chain)) && (!state.confidence || r.confidence === state.confidence) && (!state.quick.has('watchlist') || watchSet.has(r.slug)) && (!state.quick.has('tvl') || r.tvl_usd > 100e6) && (!state.quick.has('young') || finite(r.age_days) && r.age_days < 180);
      }).sort((a,b) => {
        const av = sortValue(a,state.sort), bv = sortValue(b,state.sort);
        if (av === null || bv === null) return av === bv ? a.slug.localeCompare(b.slug) : av === null ? 1 : -1;
        const diff = typeof av === 'string' ? av.localeCompare(bv) : av - bv;
        return diff * state.dir || a.slug.localeCompare(b.slug);
      });
      const valueKey = isLive ? 'mcap_usd' : 'implied_value_usd';
      const top = Math.max(1, ...source.map(r => r[valueKey] || 0));
      $('table-body').innerHTML = filtered.map(r => {
        const rank = r.rank ?? live.indexOf(r) + 1;
        const chains = chainsOf(r);
        const isWatch = !isLive && watchSet.has(r.slug);
        const ratio = r.tvl_usd > 0 && finite(r.mcap_usd) ? r.mcap_usd / r.tvl_usd : null;
        return `<tr${state.selected === r.slug ? ' class="is-selected"' : ''}><td class="rank">${rank <= 3 ? `<span class="rank-top">${rank}</span>` : String(rank).padStart(2,'0')}</td><td><div class="protocol-cell">${avatar(r)}<div class="protocol-info"><button class="protocol-name" data-detail="${esc(r.slug)}" title="${esc(r.name)}">${esc(r.name)}</button><div class="protocol-sub">${isWatch ? '<span class="watch-star" title="On the watchlist" aria-label="On the watchlist">☆</span>' : ''}<span class="slug">${esc(r.slug)}</span></div></div></div></td><td><span class="category-chip ${(data.model?.STRONG_CATEGORIES || []).includes(r.category) ? 'strong' : ''}">${esc(r.category || 'Uncategorized')}</span></td><td><div class="chain-list" title="${esc(chains.join(', '))}">${chains.slice(0,3).map(c => `<span class="chain">${esc(c)}</span>`).join('')}${chains.length > 3 ? `<span class="chain-more">+${chains.length-3}</span>` : ''}${chains.length ? '' : '—'}</div></td><td class="num">${usd(r.tvl_usd)}</td><td class="num">${change(r.change_7d)}</td><td class="num age-cell">${isLive ? mult(ratio) : age(r.age_days)}</td><td class="num value-cell">${usd(r[valueKey])}<div class="value-bar"><span style="width:${Math.min(100,Math.max(0,(r[valueKey] || 0)/top*100)).toFixed(2)}%"></span></div></td><td>${confidence(r.confidence)}</td><td class="farm"><button class="farm-button" data-detail="${esc(r.slug)}" aria-label="${isLive ? 'View details for' : 'View farm plan for'} ${esc(r.name)}" aria-haspopup="dialog">${isLive ? 'View' : 'Farm'} <span aria-hidden="true">↗</span></button></td></tr>`;
      }).join('');
      $('empty').hidden = filtered.length > 0;
      setText('results-count', `${filtered.length} of ${source.length} protocols`);
      $('reset').hidden = !(state.search || state.category || state.chain || state.confidence || state.quick.size);
      document.querySelectorAll('[data-filter]').forEach(button => button.setAttribute('aria-pressed', state.quick.has(button.dataset.filter) ? 'true' : 'false'));
      headers();
      syncHash();
    }
    function reset() {
      state.search = state.category = state.chain = state.confidence = '';
      state.quick.clear();
      ['search','category','chain','confidence'].forEach(id => { $(id).value = ''; });
      render();
    }
    let returnFocus;
    function showPanel(html, eyebrow) {
      returnFocus = document.activeElement;
      setText('drawer-eyebrow', eyebrow);
      $('drawer-content').innerHTML = html;
      if (!$('drawer').open) $('drawer').showModal();
      $('drawer').scrollTop = 0;
      document.body.classList.add('drawer-open');
      $('drawer').querySelector('[data-close]').focus();
    }
    function detail(slug) {
      const isLive = state.view === 'live';
      const r = (isLive ? live : rows).find(row => row.slug === slug);
      if (!r) return;
      state.selected = slug;
      render();
      const heading = `<div class="drawer-protocol">${avatar(r)}<div><h2 id="drawer-title">${esc(r.name)}</h2><p class="drawer-slug">${esc(r.slug)}</p></div></div><div class="drawer-tags"><span class="category-chip">${esc(r.category)}</span>${watchSet.has(r.slug) ? '<span class="chip">☆ Watchlist</span>' : ''}${confidence(r.confidence)}</div><p class="detail-chains">${esc(chainsOf(r).join(' · ') || 'No deployment chains in snapshot')}</p>`;
      if (isLive) {
        showPanel(heading + `<div class="live-metrics"><div>Market cap<strong>${usd(r.mcap_usd)}</strong></div><div>TVL<strong>${usd(r.tvl_usd)}</strong><p>${change(r.change_7d)}</p></div></div>`, 'LIVE TOKEN BENCHMARK');
        return;
      }
      const f = r.score_factors || {};
      const base = finite(f.tvl_usd) && finite(f.growth_applied) && finite(f.age_factor) && finite(f.category_weight) && finite(f.chain_bonus) ? f.tvl_usd * (1+f.growth_applied) * f.age_factor * f.category_weight * f.chain_bonus : null;
      const factors = [['TVL base',usd(f.tvl_usd)],['Growth applied',mult(f.growth_applied)],['Age factor',mult(f.age_factor)],['Category weight',mult(f.category_weight)],['Chain bonus',mult(f.chain_bonus)],['Comparable component',usd(f.comparable_component)]];
      const stepTitles = ['Prepare','Deploy capital','Weekly routine','Hold window','Wallet hygiene','Launch signals'];
      const band = finite(r.ci_high_usd) && r.implied_value_usd > 0 ? Math.round((r.ci_high_usd/r.implied_value_usd-1)*100) : null;
      showPanel(heading + `<div class="estimate-card"><div class="section-label">Model-implied value</div><div class="estimate-main"><strong>${usd(r.implied_value_usd)}</strong><small>Model ${esc(modelVersion)}</small></div><div class="ci-label"><span>Confidence interval</span><strong>${usd(r.ci_low_usd)} — ${usd(r.ci_high_usd)}</strong></div><div class="range-track" role="img" aria-label="Estimate ${usd(r.implied_value_usd)} within range ${usd(r.ci_low_usd)} to ${usd(r.ci_high_usd)}"><span></span></div><div class="range-endpoints"><span>Lower estimate</span><span>Implied value</span><span>Upper estimate</span></div><p class="band-note">${band === null ? '' : '±' + band + '% · '}Heuristic uncertainty band, not a statistically calibrated interval.</p></div><section class="detail-section"><h3>Inside the estimate <span>6 MODEL INPUTS</span></h3><div class="factor-grid">${factors.map(([label,value],i) => `<div class="factor-row"><div><span class="factor-index">0${i+1}</span>${label}</div><strong>${value}</strong></div>`).join('')}<div class="factor-row final"><div>Weighted base component</div><strong>${usd(base)}</strong></div></div><p class="factor-caption">Base = TVL × (1 + growth applied) × age × category × chain. Blend ${usd(base)} base and ${usd(f.comparable_component)} comparable component at 50% each, then round down to ${usd(r.implied_value_usd)}.</p><div class="comparable-card"><div><div class="section-label">Comparable median ratio</div><p>${esc(r.category)} · peer market cap / TVL</p></div><strong>${mult(r.comparable_median_ratio)}</strong></div></section><section class="detail-section"><h3>Your farm plan <span>${(r.farm_steps || []).length} STEPS</span></h3><ol class="farm-plan">${(r.farm_steps || []).map((step,i) => `<li><div><h4>${esc(stepTitles[i] || 'Next action')}</h4><p>${esc(step)}</p></div></li>`).join('')}</ol>${r.farm_steps?.length ? '' : '<p class="factor-caption">No farm plan supplied in this snapshot.</p>'}</section>`, 'PROTOCOL INTELLIGENCE');
    }
    function methodology() {
      state.selected = null; syncHash();
      const weights = Object.entries(data.model?.CATEGORY_WEIGHTS || {}).map(([key,value]) => `${esc(key)} <b>${mult(value)}</b>`).join(' · ');
      showPanel(`<h2 id="drawer-title">A model, not a crystal ball.</h2><p class="method-intro">On-chain traction meets live-peer valuations. Every input comes from the sealed snapshot.</p><div class="formula-box"><div class="section-label">MODEL ${esc(modelVersion)}</div><p>Base = TVL × (1 + growth) × age × category × chain<br>Comparable = TVL × category median × age</p><p class="formula-result">Value = floor(max(1, 0.50 × Base + 0.50 × Comparable))</p></div><section class="method-section"><h3><span>01</span> Traction, with limits</h3><p>Clamp the numeric 7-day percentage to <b>0.00–2.00</b>. Thus 1.5% gives growth 1.50 and a <b>2.50×</b> term. Negative or missing growth gives 0.00; ≥2% gives the maximum <b>3.00×</b> term.</p></section><section class="method-section"><h3><span>02</span> Age, category & chains</h3><p>Age = max(0.15, 1 − 0.85 × days / 1,095): linear decay from <b>1.00×</b> to <b>0.15×</b> over three years. Missing dates use ten years.<br>Weights: ${weights}. Other categories: <b>1.00×</b>.<br>Each chain after the first adds <b>0.05×</b>, capped at <b>1.40×</b>.</p></section><section class="method-section"><h3><span>03</span> Comparable medians</h3><p>Use the median <b>market cap / TVL</b> of same-category peers with known caps and positive TVL. Average the middle two for even groups; no peers defaults to <b>1.00×</b>. The comparable component receives half the final weight.</p></section><section class="method-section"><h3><span>04</span> Confidence bands</h3><p>Start at <b>±25%</b>. Add <b>20 points</b> each for missing growth and listing date, plus <b>10</b> for each chain short of three. Floor the lower bound (minimum $1); round the upper up.</p><div class="confidence-bands"><div class="confidence-band">${confidence('high')}<strong>≤ ±25%</strong></div><div class="confidence-band">${confidence('medium')}<strong>≤ ±45%</strong></div><div class="confidence-band">${confidence('low')}<strong>&gt; ±45%</strong></div></div></section><p class="method-note">Heuristic bands, not statistically calibrated intervals. Confidence reflects input completeness, not launch probability. The board retains ${watchCount} explicit watchlist members plus up to 160 pre-token protocols below ${usd(data.floor_usd)} TVL. Live caps are observed benchmarks. Implied values are our estimates, not predictions of a token launch.</p>`, 'TRANSPARENT BY DESIGN');
    }
    document.addEventListener('click', event => {
      const method = event.target.closest('[data-method]');
      if (method) { event.preventDefault(); methodology(); return; }
      if (event.target.closest('[data-close]')) { $('drawer').close(); return; }
      if (event.target.closest('[data-reset], #reset')) { reset(); return; }
      const tab = event.target.closest('[data-view]');
      if (tab && state.view !== tab.dataset.view) {
        state.view = tab.dataset.view;
        state.sort = state.view === 'board' ? 'implied_value_usd' : 'mcap_usd'; state.dir = -1;
        state.selected = null;
        document.querySelectorAll('[data-view]').forEach(t => { const active = t.dataset.view === state.view; t.classList.toggle('active',active); t.setAttribute('aria-selected',String(active)); });
        $('confidence').disabled = state.view === 'live';
        document.querySelectorAll('[data-filter]').forEach(b => { b.disabled = state.view === 'live' && b.dataset.filter !== 'tvl'; });
        setText('board-note', state.view === 'board' ? 'Ranked by implied value' : 'Observed live-token valuations');
        setText('value-legend', state.view === 'board' ? 'Value bars are relative to the top-ranked protocol' : 'Market cap bars are relative to the largest live benchmark');
        options(); reset(); document.querySelector('.table-scroll').scrollTop = 0; return;
      }
      const chip = event.target.closest('[data-filter]');
      if (chip && !chip.disabled) { state.quick.has(chip.dataset.filter) ? state.quick.delete(chip.dataset.filter) : state.quick.add(chip.dataset.filter); render(); return; }
      const sort = event.target.closest('[data-sort]');
      if (sort) { state.dir = state.sort === sort.dataset.sort ? -state.dir : ['rank','name','category','chains','age_days'].includes(sort.dataset.sort) ? 1 : -1; state.sort = sort.dataset.sort; render(); return; }
      const button = event.target.closest('[data-detail]');
      if (button) detail(button.dataset.detail);
    });
    $('filters').addEventListener('input', event => {
      if (['search','category','chain','confidence'].includes(event.target.id)) { state[event.target.id] = event.target.id === 'search' ? event.target.value.trim().toLowerCase() : event.target.value; render(); document.querySelector('.table-scroll').scrollTop = 0; }
    });
    $('drawer').addEventListener('click', event => { if (event.target === $('drawer')) { const rect = $('drawer').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('drawer').close(); } });
    $('drawer').addEventListener('close', () => { if ($('drawer').open) return; document.body.classList.remove('drawer-open'); state.selected = null; render(); if (returnFocus?.isConnected) returnFocus.focus(); else $('board-title').focus(); });
    document.addEventListener('keydown', event => {
      const tag = document.activeElement?.tagName;
      if (event.key === '/' && !$('drawer').open && !['INPUT','SELECT','TEXTAREA'].includes(tag)) { event.preventDefault(); $('search').focus(); }
      if (event.target.matches('[role="tab"]') && ['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); const next = document.querySelector(`[data-view="${state.view === 'board' ? 'live' : 'board'}"]`); next.click(); next.focus(); }
    });
    window.addEventListener('hashchange', readHash);
    options(); readHash();
  }
  if (window.RADAR) init(window.RADAR);
  else {
    const script = document.createElement('script');
    script.src = '../data.js';
    script.onload = () => { if (window.RADAR) init(window.RADAR); };
    script.onerror = () => { script.onerror = () => { $('results-count').textContent = 'Sealed snapshot unavailable.'; }; script.src = '../out/data.js'; };
    document.head.appendChild(script);
  }
})();
