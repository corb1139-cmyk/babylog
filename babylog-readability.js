/**
 * 1) 세로 타임라인 충돌 회피 렌더러
 * items: [{ id, minutesFromMidnight, durationMin, type: 'feed-l'|'feed-r'|'pump', label, tags: ['대'|'소'|'목욕'] }]
 */
export function renderVerticalTimeline(containerEl, items = []) {
  const MIN_GAP_MIN = 28; // 인접 행 겹침 방지용 최소 시간 간격(분)
  const sorted = [...items].sort((a, b) => a.minutesFromMidnight - b.minutesFromMidnight);

  // 충돌 회피용 표시 시각(y) 계산
  let lastY = -Infinity;
  const placed = sorted.map((item) => {
    const y = Math.max(item.minutesFromMidnight, lastY + MIN_GAP_MIN);
    lastY = y;
    return { ...item, y };
  });

  const totalHeight = Math.max(760, (lastY + 40) * 0.55);
  const scale = totalHeight / 1440;

  const colorMap = {
    'feed-l': 'var(--bl-feed-l)',
    'feed-r': 'var(--bl-feed-r)',
    pump: 'var(--bl-pump)',
  };
  const tagColorMap = {
    대: 'var(--bl-poo)',
    소: 'var(--bl-pee)',
    목욕: 'var(--bl-bath)',
  };

  const ticks = [0, 180, 360, 540, 720, 900, 1080, 1260, 1440]
    .map((m) => {
      const hh = String(Math.floor(m / 60)).padStart(2, '0');
      const top = m * scale;
      return `<span class="v-timeline-axis-tick" style="top:${top}px">${hh}:00</span>`;
    })
    .join('');

  const rowsHtml = placed
    .map((item) => {
      const top = item.y * scale;
      const barColor = colorMap[item.type] || 'var(--bl-feed-l)';
      const badges = (item.tags || [])
        .map(
          (t) =>
            `<span class="v-badge" style="background:${tagColorMap[t] || '#6b7684'}">${t}</span>`
        )
        .join('');

      return `
        <div style="position:absolute;left:0;right:0;top:${top}px;display:grid;grid-template-columns:minmax(0,1fr) 36px;align-items:center;gap:6px;">
          <button type="button" class="v-timeline-row" data-id="${item.id}" style="margin:0;border:0;text-align:left;cursor:pointer;">
            <span class="v-timeline-bar" style="background:${barColor}"></span>
            <span style="overflow:hidden;text-overflow:ellipsis;">${item.label}</span>
          </button>
          <div class="v-timeline-badges">${badges}</div>
        </div>
      `;
    })
    .join('');

  containerEl.innerHTML = `
    <div class="v-timeline" style="height:${totalHeight}px;">
      <div class="v-timeline-axis">${ticks}</div>
      <div class="v-timeline-track">${rowsHtml}</div>
      <div aria-hidden="true"></div>
    </div>
  `;
}

/**
 * 2) 24시간 시계형 패턴 (바깥 링: 수유 호, 안쪽 링: 대/소/목욕 점, 중앙: 날짜/총량)
 */
export function renderClockPattern(containerEl, { dateLabel, totalLabel, feeds = [], events = [] }) {
  const toAngle = (min) => ((min / 1440) * 360 - 90) * (Math.PI / 180);
  const polar = (cx, cy, r, min) => {
    const a = toAngle(min);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  };

  const cx = 140;
  const cy = 140;
  const outerR = 104;
  const innerR = 80;

  const arcs = feeds
    .map((f) => {
      const startMin = f.minutesFromMidnight;
      const endMin = startMin + Math.max(f.durationMin || 6, 6);
      const p1 = polar(cx, cy, outerR, startMin);
      const p2 = polar(cx, cy, outerR, endMin);
      const largeArc = endMin - startMin > 720 ? 1 : 0;
      const stroke = f.side === 'R' ? 'var(--bl-feed-r)' : 'var(--bl-feed-l)';
      return `<path d="M ${p1.x} ${p1.y} A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x} ${p2.y}"
        fill="none" stroke="${stroke}" stroke-width="10" stroke-linecap="round" />`;
    })
    .join('');

  const tagColor = { 대: 'var(--bl-poo)', 소: 'var(--bl-pee)', 목욕: 'var(--bl-bath)' };
  const dots = events
    .map((e) => {
      const p = polar(cx, cy, innerR, e.minutesFromMidnight);
      return `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="${tagColor[e.tag] || '#6b7684'}" />`;
    })
    .join('');

  const labels = [
    { t: '00', m: 0, x: 140, y: 16 },
    { t: '06', m: 360, x: 264, y: 144 },
    { t: '12', m: 720, x: 140, y: 272 },
    { t: '18', m: 1080, x: 16, y: 144 },
  ]
    .map(
      (l) =>
        `<text x="${l.x}" y="${l.y}" text-anchor="middle" font-size="11" fill="#6b7684">${l.t}</text>`
    )
    .join('');

  containerEl.innerHTML = `
    <div class="clock-pattern-wrap">
      <svg class="clock-pattern-svg" viewBox="0 0 280 280" role="img" aria-label="24시간 패턴">
        <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="#eef1f4" stroke-width="12" />
        <circle cx="${cx}" cy="${cy}" r="${innerR}" fill="none" stroke="#f3f5f7" stroke-width="2" stroke-dasharray="3 4" />
        ${arcs}
        ${dots}
        ${labels}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="15" font-weight="700" fill="#191f28">${dateLabel}</text>
        <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="12" fill="#6b7684">${totalLabel}</text>
      </svg>
      <div class="clock-legend">
        <span class="clock-legend-item"><i class="clock-legend-dot" style="background:var(--bl-feed-l)"></i>왼쪽 수유</span>
        <span class="clock-legend-item"><i class="clock-legend-dot" style="background:var(--bl-feed-r)"></i>오른쪽 수유</span>
        <span class="clock-legend-item"><i class="clock-legend-dot" style="background:var(--bl-poo)"></i>대변</span>
        <span class="clock-legend-item"><i class="clock-legend-dot" style="background:var(--bl-pee)"></i>소변</span>
        <span class="clock-legend-item"><i class="clock-legend-dot" style="background:var(--bl-bath)"></i>목욕</span>
      </div>
    </div>
  `;
}
