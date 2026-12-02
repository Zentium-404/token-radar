document.addEventListener('DOMContentLoaded', () => {
    const RADAR = window.RADAR || {
        as_of: 'N/A',
        source: 'N/A',
        model_version: '0.0.0',
        watchlist_size: 0,
        board_size: 0,
        early_size: 0,
        live_size: 0,
        model: {},
        rows: [],
        live: []
    };

    const formatUSD = (val) => {
        if (val === null || val === undefined) return '$0';
        const abs = Math.abs(val);
        if (abs >= 1e9) return '$' + (val / 1e9).toFixed(2) + 'B';
        if (abs >= 1e6) return '$' + (val / 1e6).toFixed(2) + 'M';
        if (abs >= 1e3) return '$' + (val / 1e3).toFixed(2) + 'K';
        return '$' + val.toFixed(2);
    };

    const formatChange = (val) => {
        const sign = val >= 0 ? '▲' : '▼';
        const cls = val >= 0 ? 'val-up' : 'val-down';
        return `<span class="${cls}">${sign} ${Math.abs(val).toFixed(1)}%</span>`;
    };

    const getFarmingPlan = (p) => {
        const steps = [
            { t: 'Wallet Prep', d: `Setup secure wallet and bridge funds to ${p.chains.join(', ')}.` },
            { t: 'Action', d: p.category === 'DEX' ? 'Provide liquidity in key pairs and stake LP tokens.' : 'Deposit assets and optimize yield by compounding daily.' },
            { t: 'Activity', d: `Maintain weekly interaction with ${p.name} to ensure active user status.` },
            { t: 'Hold Window', d: `Based on age ${p.age_days}d, hold until TGE or 30 days post-launch.` }
        ];
        return steps.map(s => `<div class="plan-step"><strong>${s.t}</strong>${s.d}</div>`).join('');
    };

    const renderHeader = () => {
        document.getElementById('as-of').textContent = RADAR.as_of;
        document.getElementById('source').textContent = RADAR.source;
        document.getElementById('model-version').textContent = RADAR.model_version;
        
        const totalTvl = RADAR.rows.reduce((sum, r) => sum + (r.tvl_usd || 0), 0);
        document.getElementById('stat-watchlist').textContent = RADAR.watchlist_size;
        document.getElementById('stat-board').textContent = RADAR.board_size;
        document.getElementById('stat-early').textContent = RADAR.early_size;
        document.getElementById('stat-live').textContent = RADAR.live_size;
        document.getElementById('stat-tvl').textContent = formatUSD(totalTvl);
    };

    const renderFormula = () => {
        const m = RADAR.model;
        const html = `
            <p><strong>Formula:</strong> Implied Value = (TVL &times; ${m.multiplier || '1.0'}) &times; Growth Multiplier &times; Maturity Multiplier</p>
            <p><strong>Constants:</strong> Base Multiplier: ${m.multiplier || '1.0'}, Risk Adjustment: ${m.risk || '1.0'}</p>
        `;
        document.getElementById('formula-explanation').innerHTML = html;
    };

    const renderTable = (data, targetId, isLive = false) => {
        const tbody = document.querySelector(`#${targetId} tbody`);
        tbody.innerHTML = '';
        data.forEach((p, idx) => {
            const tr = document.createElement('tr');
            if (!isLive) {
                tr.innerHTML = `
                    <td>${p.rank}</td>
                    <td><span class="bold">${p.name}</span><br><small>${p.slug}</small></td>
                    <td>${p.category}</td>
                    <td>${p.chains.map(c => `<span class="badge">${c}</span>`).join('')}</td>
                    <td>${formatUSD(p.tvl_usd)}</td>
                    <td>${formatChange(p.change_7d)}</td>
                    <td>${p.age_days}</td>
                    <td class="bold">${formatUSD(p.implied_value_usd)}</td>
                    <td>${p.growth_multiplier}x</td>
                    <td>${p.maturity_multiplier}x</td>
                `;
                tr.onclick = () => openDetail(p);
            } else {
                tr.innerHTML = `
                    <td>${p.name}</td>
                    <td>${formatUSD(p.mcap_usd)}</td>
                    <td>${formatUSD(p.tvl_usd)}</td>
                    <td>${formatChange(p.change_7d)}</td>
                `;
            }
            tbody.appendChild(tr);
        });
    };

    const openDetail = (p) => {
        const body = document.getElementById('panel-body');
        const m = RADAR.model;
        const calc = `(${p.tvl_usd} * ${m.multiplier || 1}) * ${p.growth_multiplier} * ${p.maturity_multiplier} = ${p.implied_value_usd}`;
        
        body.innerHTML = `
            <h2 class="bold">${p.name}</h2>
            <p>Slug: ${p.slug}</p>
            <hr style="border:0; border-top:1px solid var(--border); margin: 1rem 0;">
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 0.85rem;">
                <div>Category: ${p.category}</div>
                <div>Age: ${p.age_days} days</div>
                <div>TVL: ${formatUSD(p.tvl_usd)}</div>
                <div>7d Change: ${p.change_7d}%</div>
                <div>Growth Mult: ${p.growth_multiplier}x</div>
                <div>Maturity Mult: ${p.maturity_multiplier}x</div>
            </div>
            <div style="margin-top: 1rem; padding: 1rem; background: #1e1e24; border-radius: 4px;">
                <strong>Computation:</strong><br>
                <small>${calc}</small>
            </div>
            <h3 style="margin-top: 2rem;">Farming Plan</h3>
            ${getFarmingPlan(p)}
            <div style="margin-top: 1rem;">
                <strong>Chains:</strong> ${p.chains.join(', ')}
            </div>
        `;
        document.getElementById('detail-panel').classList.add('open');
    };

    document.getElementById('close-panel').onclick = () => {
        document.getElementById('detail-panel').classList.remove('open');
    };

    const applyFilters = () => {
        const search = document.getElementById('search-box').value.toLowerCase();
        const cat = document.getElementById('filter-category').value;
        const chain = document.getElementById('filter-chain').value;
        const sort = document.getElementById('sort-select').value;

        let filtered = RADAR.rows.filter(r => {
            const matchSearch = r.name.toLowerCase().includes(search) || r.slug.toLowerCase().includes(search);
            const matchCat = !cat || r.category === cat;
            const matchChain = !chain || r.chains.includes(chain);
            return matchSearch && matchCat && matchChain;
        });

        filtered.sort((a, b) => (b[sort] || 0) - (a[sort] || 0));
        renderTable(filtered, 'radar-table');
    };

    // Setup filters
    const cats = [...new Set(RADAR.rows.map(r => r.category))];
    const chains = [...new Set(RADAR.rows.flatMap(r => r.chains))];
    
    const catSel = document.getElementById('filter-category');
    cats.forEach(c => catSel.add(new Option(c, c)));
    
    const chainSel = document.getElementById('filter-chain');
    chains.forEach(c => chainSel.add(new Option(c, c)));

    ['search-box', 'filter-category', 'filter-chain', 'sort-select'].forEach(id => {
        document.getElementById(id).addEventListener('input', applyFilters);
    });

    renderHeader();
    renderFormula();
    renderTable(RADAR.rows, 'radar-table');
    renderTable(RADAR.live, 'live-table', true);
    applyFilters();
});