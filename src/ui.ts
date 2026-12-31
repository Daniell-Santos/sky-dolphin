import { getAssetUrl } from './assets.ts';
import { ACHIEVEMENTS } from './missions.ts';
import {
  buyComboObject,
  buyOrEquipColor,
  buyOrEquipSkin,
  buyUpgrade,
  COMBO_OBJECTS,
  DOLPHIN_COLORS,
  getUpgradeCost,
  SKINS,
  UPGRADES,
} from './shop.ts';
import { exportSaveCode, importSaveCode, persistSave } from './storage.ts';
import type { DifficultyId, SaveData, ZoneId } from './types.ts';
import { DIFFICULTY_CONFIG } from './zones.ts';

export type ModalTab = 'upgrades' | 'combos' | 'skins' | 'records';

const GAME_URL = 'https://daniell-santos.github.io/sky-dolphin/';
const FONT = "'Fredoka', 'Arial Rounded MT Bold', ui-rounded, system-ui, sans-serif";

const ZONE_META: Record<ZoneId, { label: string; icon: string; rank: number }> = {
  submarino: { label: 'Submarino', icon: '🌊', rank: 0 },
  cidade: { label: 'Cidade', icon: '🏙️', rank: 1 },
  ceu: { label: 'Céu', icon: '☁️', rank: 2 },
  doces: { label: 'Mundo Doce', icon: '🍭', rank: 3 },
  estratosfera: { label: 'Estratosfera', icon: '🌌', rank: 4 },
  espaco: { label: 'Espaço', icon: '🪐', rank: 5 },
  hiperespaco: { label: 'Galáxia', icon: '✨', rank: 6 },
};

const DIFF_BADGE: Record<DifficultyId, string> = {
  normal: 'N',
  hard: 'D',
  hardcore: 'H',
};

export async function shareRecord(save: SaveData): Promise<'shared' | 'copied' | 'failed'> {
  const zone = ZONE_META[save.highestZone] ?? ZONE_META.cidade;
  const text = `Fiz ${save.bestScore} pts (${save.bestAltitudeM}m - ${zone.icon} ${zone.label}) no Sky Dolphin! Consegue bater meu recorde?`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Sky Dolphin', text, url: GAME_URL });
      return 'shared';
    }
  } catch {
    // Fallback to clipboard
  }
  try {
    await navigator.clipboard.writeText(`${text} ${GAME_URL}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export class ShopModal {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private coinsEl: HTMLSpanElement;
  private headerTitleEl: HTMLSpanElement;
  private toastEl: HTMLDivElement;
  private tab: ModalTab = 'upgrades';
  private save: SaveData;
  private onBuy: () => void;
  private onImport?: (newSave: SaveData) => void;
  public open = false;

  constructor(
    container: HTMLElement,
    save: SaveData,
    onBuy: () => void,
    onImport?: (newSave: SaveData) => void,
  ) {
    this.save = save;
    this.onBuy = onBuy;
    this.onImport = onImport;

    this.root = document.createElement('div');
    this.root.style.cssText = `position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,0.58);backdrop-filter:blur(5px);z-index:30;padding:8px;font-family:${FONT};`;

    // Candy-cartoon beveled sky-blue frame + cream interior (matches Board 3!)
    const card = document.createElement('div');
    card.style.cssText =
      'width:min(100%,670px);max-height:94%;display:flex;flex-direction:column;border-radius:22px;background:#fff7e6;border:5px solid #38bdf8;box-shadow:0 0 0 3.5px #261c47,0 14px 36px rgba(15,23,42,0.5);color:#261c47;overflow:hidden;';

    const header = document.createElement('div');
    header.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;padding:8px 14px;background:linear-gradient(180deg,#7dd3fc,#0ea5e9);border-bottom:3px solid #261c47;gap:8px;flex-shrink:0;';

    const titleWrap = document.createElement('div');
    titleWrap.style.cssText = 'font-weight:700;font-size:17px;display:flex;align-items:center;gap:10px;color:#fff;text-shadow:0 2px 0 #261c47;';
    this.headerTitleEl = document.createElement('span');
    this.headerTitleEl.textContent = 'LOJA & SKINS';

    this.coinsEl = document.createElement('span');
    this.coinsEl.style.cssText =
      'background:linear-gradient(180deg,#fef08a,#f59e0b);color:#261c47;border:2.5px solid #261c47;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;text-shadow:none;box-shadow:0 2px 0 #b45309;';
    titleWrap.append(this.headerTitleEl, this.coinsEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.style.cssText =
      'width:32px;height:32px;border:2.5px solid #261c47;border-radius:12px;background:linear-gradient(180deg,#fb7185,#e11d48);color:#fff;font-weight:700;font-size:15px;cursor:pointer;box-shadow:0 3px 0 #9f1239;line-height:1;';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hide();
    });
    header.append(titleWrap, closeBtn);

    const tabs = document.createElement('div');
    tabs.style.cssText =
      'display:flex;gap:6px;padding:7px 12px;background:#fef3c7;border-bottom:2.5px solid #fde68a;overflow-x:auto;flex-shrink:0;';

    const tabDefs: Array<[ModalTab, string]> = [
      ['upgrades', '⚡ Upgrades'],
      ['skins', '🐬 Skins'],
      ['combos', '🚀 Combos'],
      ['records', '🏆 Recordes'],
    ];
    tabDefs.forEach(([t, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.tab = t;
      btn.textContent = label;
      btn.style.cssText = `border:2.5px solid #261c47;border-radius:14px;padding:5px 12px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;font-family:${FONT};`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.tab = t;
        this.render();
      });
      tabs.appendChild(btn);
    });

    this.bodyEl = document.createElement('div');
    this.bodyEl.style.cssText = 'padding:10px 12px;overflow-y:auto;flex:1;';

    card.append(header, tabs, this.bodyEl);
    this.root.appendChild(card);
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    container.appendChild(this.root);

    this.toastEl = document.createElement('div');
    this.toastEl.style.cssText = `position:absolute;left:50%;top:14px;transform:translateX(-50%);display:none;max-width:90%;padding:9px 15px;border-radius:16px;background:#fff7e6;border:3px solid #261c47;box-shadow:0 4px 0 #f59e0b,0 10px 24px rgba(0,0,0,0.35);color:#261c47;font-size:12px;font-weight:700;text-align:center;z-index:40;font-family:${FONT};`;
    container.appendChild(this.toastEl);
  }

  public showToast(message: string, ms = 3200): void {
    this.toastEl.textContent = message;
    this.toastEl.style.display = 'block';
    setTimeout(() => {
      if (this.toastEl.textContent === message) {
        this.toastEl.style.display = 'none';
      }
    }, ms);
  }

  public show(save: SaveData, initialTab: ModalTab = 'upgrades'): void {
    this.save = save;
    this.tab = initialTab;
    this.open = true;
    this.root.style.display = 'flex';
    this.render();
  }

  public hide(): void {
    this.open = false;
    this.root.style.display = 'none';
  }

  private render(): void {
    this.headerTitleEl.textContent =
      this.tab === 'records' ? '🏆 RECORDES & CONQUISTAS' : 'LOJA & SKINS';
    this.coinsEl.textContent = `🪙 ${this.save.coins}`;
    this.root.querySelectorAll<HTMLButtonElement>('button[data-tab]').forEach((b) => {
      const active = b.dataset.tab === this.tab;
      b.style.background = active
        ? 'linear-gradient(180deg,#7dd3fc,#0284c7)'
        : 'linear-gradient(180deg,#fde68a,#f59e0b)';
      b.style.color = active ? '#ffffff' : '#261c47';
      b.style.boxShadow = active ? '0 3px 0 #0369a1' : '0 2px 0 #b45309';
    });

    this.bodyEl.innerHTML = '';

    if (this.tab === 'records') {
      this.renderRecordsTab();
      return;
    }

    if (this.tab === 'skins') {
      // Optional tint row for Classic dolphin
      const colorBar = document.createElement('div');
      colorBar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center;';
      const lbl = document.createElement('span');
      lbl.textContent = 'Cor (Narval Roxo):';
      lbl.style.cssText = 'font-size:11px;font-weight:700;color:#475569;';
      colorBar.appendChild(lbl);
      for (const c of DOLPHIN_COLORS) {
        const owned = this.save.unlockedColors.includes(c.id);
        const eq = this.save.dolphinColor === c.id;
        const can = eq ? false : owned || this.save.coins >= c.cost;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = !can;
        btn.textContent = eq ? `● ${c.label}` : owned ? c.label : `${c.label} 🪙${c.cost}`;
        btn.style.cssText = `border:2px solid #261c47;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:700;background:${eq ? c.swatch : '#fff'};color:#261c47;cursor:${can ? 'pointer' : 'default'};opacity:${can || eq ? '1' : '0.6'};font-family:${FONT};`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (buyOrEquipColor(this.save, c.id)) {
            persistSave(this.save);
            this.onBuy();
            this.render();
          }
        });
        colorBar.appendChild(btn);
      }
      this.bodyEl.appendChild(colorBar);

      // Illustrated real sprite skin cards matching Board 3!
      const grid = document.createElement('div');
      grid.style.cssText =
        'display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:9px;';
      for (const s of SKINS) {
        const owned = this.save.unlockedSkins.includes(s.id);
        const equipped = this.save.equippedSkin === s.id;
        const can = equipped ? false : owned || this.save.coins >= s.cost;
        const card = document.createElement('div');
        card.style.cssText = `background:${s.cardBg};border:3px solid #261c47;border-radius:16px;padding:7px;display:flex;flex-direction:column;align-items:center;gap:5px;box-shadow:0 4px 0 rgba(38,28,71,0.28);`;

        const name = document.createElement('div');
        name.textContent = s.label;
        name.style.cssText =
          'font-size:12px;font-weight:700;color:#fff;text-shadow:0 1.5px 0 #261c47;text-align:center;';

        const img = document.createElement('img');
        img.src = getAssetUrl(s.assetKey);
        img.alt = s.label;
        img.style.cssText = 'width:76px;height:76px;object-fit:contain;filter:drop-shadow(0 3px 3px rgba(0,0,0,0.25));';

        const desc = document.createElement('div');
        desc.textContent = s.desc;
        desc.style.cssText = 'font-size:10px;font-weight:600;color:rgba(255,255,255,0.95);text-align:center;line-height:1.15;';

        const btn = this.candyBtn(
          equipped ? 'EM USO' : owned ? 'EQUIPAR' : `🪙 ${s.cost}`,
          equipped ? 'pink' : owned ? 'green' : can ? 'gold' : 'gray',
          can,
          () => {
            if (buyOrEquipSkin(this.save, s.id)) {
              persistSave(this.save);
              this.onBuy();
              this.render();
            }
          },
        );
        card.append(name, img, desc, btn);
        grid.appendChild(card);
      }
      this.bodyEl.appendChild(grid);
      return;
    }

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:8px;';

    if (this.tab === 'upgrades') {
      for (const u of UPGRADES) {
        const lvl = this.save.upgrades[u.id];
        const maxed = lvl >= u.maxLevel;
        const cost = getUpgradeCost(u.id, lvl);
        const can = !maxed && this.save.coins >= cost;
        grid.appendChild(
          this.itemCard(
            `${u.icon} ${u.label}`,
            `${u.desc} • Nv ${lvl}/${u.maxLevel}`,
            null,
            maxed ? 'MÁXIMO' : `🪙 ${cost}`,
            maxed ? 'gray' : can ? 'green' : 'gray',
            can,
            () => {
              if (buyUpgrade(this.save, u.id)) {
                persistSave(this.save);
                this.onBuy();
                this.render();
              }
            },
          ),
        );
      }
    } else {
      for (const b of COMBO_OBJECTS) {
        const owned = this.save.unlockedBoosts.includes(b.id);
        const can = !owned && this.save.coins >= b.cost;
        grid.appendChild(
          this.itemCard(
            b.label,
            b.desc,
            getAssetUrl(b.assetKey),
            owned ? 'ATIVO' : `🪙 ${b.cost}`,
            owned ? 'blue' : can ? 'gold' : 'gray',
            can,
            () => {
              if (buyComboObject(this.save, b.id)) {
                persistSave(this.save);
                this.onBuy();
                this.render();
              }
            },
          ),
        );
      }
    }
    this.bodyEl.appendChild(grid);
  }

  private renderRecordsTab(): void {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

    // Action buttons: Share + Backup Copy + Restore
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;';
    const leftBtns = document.createElement('div');
    leftBtns.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';

    const shareBtn = this.candyBtn('📤 Compartilhar', 'green', true, async () => {
      const res = await shareRecord(this.save);
      this.showToast(
        res === 'shared'
          ? 'Recorde compartilhado!'
          : res === 'copied'
            ? 'Texto copiado! Cole no WhatsApp 🚀'
            : 'Não foi possível copiar agora.',
      );
    });
    const copyBtn = this.candyBtn('💾 Copiar Backup', 'blue', true, async () => {
      const code = exportSaveCode(this.save);
      try {
        await navigator.clipboard.writeText(code);
        this.showToast('Código de Backup copiado! Cole no ícone da Tela de Início.');
      } catch {
        window.prompt('Copie seu código de backup:', code);
      }
    });
    const restoreBtn = this.candyBtn('📥 Restaurar', 'gold', true, () => {
      const pasted = window.prompt('Cole o código SD6-... (ou SD5-...) de backup:');
      if (!pasted) return;
      const parsed = importSaveCode(pasted);
      if (!parsed) {
        this.showToast('Código inválido!');
        return;
      }
      this.save = parsed;
      persistSave(this.save);
      this.onImport?.(parsed);
      this.showToast('Progresso restaurado com sucesso! 🎉');
      this.render();
    });
    leftBtns.append(shareBtn, copyBtn, restoreBtn);

    const achBadge = document.createElement('span');
    achBadge.textContent = `🏅 ${this.save.achievements.length}/${ACHIEVEMENTS.length}`;
    achBadge.style.cssText = 'font-size:12px;font-weight:700;color:#261c47;';
    actions.append(leftBtns, achBadge);
    wrap.appendChild(actions);

    // Stats grid
    const statsGrid = document.createElement('div');
    statsGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:6px;';
    const stats: Array<[string, string, string]> = [
      ['Altitude Máx', `${this.save.bestAltitudeM}m`, '#0284c7'],
      ['Distância', `${this.save.bestDistanceM}m`, '#0d9488'],
      ['Pontuação', `${this.save.bestScore}`, '#d97706'],
      ['Combo Máx', `x${Math.max(1, this.save.bestCombo)}`, '#db2777'],
      ['Rosquinhas', `${this.save.totalDonuts}`, '#ec4899'],
      ['Partidas', `${this.save.totalRuns}`, '#475569'],
    ];
    for (const [label, val, col] of stats) {
      const box = document.createElement('div');
      box.style.cssText =
        'background:#ffffff;border:2.5px solid #261c47;border-radius:12px;padding:5px;text-align:center;box-shadow:0 2px 0 rgba(38,28,71,0.18);';
      box.innerHTML = `<div style="font-size:10px;color:#64748b;font-weight:700;">${label}</div><div style="font-size:14px;color:${col};font-weight:700;">${val}</div>`;
      statsGrid.appendChild(box);
    }
    wrap.appendChild(statsGrid);

    // Achievements
    const achRow = document.createElement('div');
    achRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;';
    for (const a of ACHIEVEMENTS) {
      const got = this.save.achievements.includes(a.id);
      const chip = document.createElement('span');
      chip.textContent = `${got ? a.icon : '🔒'} ${a.label}`;
      chip.style.cssText = `font-size:10px;font-weight:700;padding:3px 8px;border-radius:999px;border:2px solid #261c47;background:${
        got ? '#fde047' : '#e2e8f0'
      };color:${got ? '#261c47' : '#64748b'};`;
      achRow.appendChild(chip);
    }
    wrap.appendChild(achRow);

    // Top 5 table
    const tableWrap = document.createElement('div');
    tableWrap.style.cssText =
      'background:#ffffff;border:2.5px solid #261c47;border-radius:12px;padding:7px 9px;';
    if (this.save.topRuns.length === 0) {
      tableWrap.innerHTML =
        '<div style="font-size:12px;color:#64748b;text-align:center;padding:6px 0;">Nenhuma partida ainda - toque em JOGAR para criar seu Top 5!</div>';
    } else {
      const head = document.createElement('div');
      head.style.cssText =
        'display:grid;grid-template-columns:28px 1fr 28px 54px 54px 100px 64px;gap:4px;font-size:10px;color:#64748b;font-weight:700;padding-bottom:3px;border-bottom:2px solid #e2e8f0;';
      head.innerHTML = '<span>#</span><span>Pontos</span><span style="text-align:center;">Dif.</span><span>Alt.</span><span>Dist.</span><span>Mundo</span><span>Data</span>';
      tableWrap.appendChild(head);
      this.save.topRuns.forEach((r, idx) => {
        const meta = ZONE_META[r.zone] ?? ZONE_META.cidade;
        const diffHtml = r.difficulty
          ? `<span title="${DIFFICULTY_CONFIG[r.difficulty].label}" style="display:inline-block;min-width:18px;text-align:center;font-size:9px;font-weight:700;padding:1px 4px;border-radius:6px;border:1.5px solid #261c47;background:${DIFFICULTY_CONFIG[r.difficulty].color};color:#fff;">${DIFF_BADGE[r.difficulty]}</span>`
          : '<span style="text-align:center;color:#94a3b8;">-</span>';
        const row = document.createElement('div');
        row.style.cssText =
          'display:grid;grid-template-columns:28px 1fr 28px 54px 54px 100px 64px;gap:4px;font-size:11px;font-weight:700;padding:4px 0;color:#261c47;align-items:center;';
        row.innerHTML = `<span>#${idx + 1}</span><span style="color:#d97706;">${r.score}</span><span style="text-align:center;">${diffHtml}</span><span>${r.altitudeM}m</span><span>${r.distanceM}m</span><span>${meta.icon} ${meta.label}</span><span style="font-size:10px;color:#64748b;">${r.date}</span>`;
        tableWrap.appendChild(row);
      });
    }
    wrap.appendChild(tableWrap);
    this.bodyEl.appendChild(wrap);
  }

  private candyBtn(
    label: string,
    theme: 'green' | 'gold' | 'blue' | 'pink' | 'gray',
    enabled: boolean,
    onClick: () => void,
  ): HTMLButtonElement {
    const palette = {
      green: ['linear-gradient(180deg,#4ade80,#16a34a)', '#166534', '#fff'],
      gold: ['linear-gradient(180deg,#fef08a,#f59e0b)', '#b45309', '#261c47'],
      blue: ['linear-gradient(180deg,#7dd3fc,#0284c7)', '#0369a1', '#fff'],
      pink: ['linear-gradient(180deg,#f472b6,#db2777)', '#9d174d', '#fff'],
      gray: ['linear-gradient(180deg,#cbd5e1,#94a3b8)', '#64748b', '#334155'],
    }[theme];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.disabled = !enabled;
    btn.style.cssText = `border:2.5px solid #261c47;border-radius:12px;padding:5px 10px;font-weight:700;font-size:11px;background:${palette[0]};color:${palette[2]};box-shadow:0 3px 0 ${palette[1]};cursor:${enabled ? 'pointer' : 'default'};font-family:${FONT};white-space:nowrap;`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  private itemCard(
    titleText: string,
    descText: string,
    imgUrl: string | null,
    btnText: string,
    theme: 'green' | 'gold' | 'blue' | 'pink' | 'gray',
    enabled: boolean,
    onClick: () => void,
  ): HTMLDivElement {
    const el = document.createElement('div');
    el.style.cssText =
      'background:#ffffff;border:3px solid #261c47;border-radius:14px;padding:8px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;box-shadow:0 3px 0 rgba(38,28,71,0.18);align-items:center;text-align:center;';
    if (imgUrl) {
      const img = document.createElement('img');
      img.src = imgUrl;
      img.alt = titleText;
      img.style.cssText = 'width:52px;height:52px;object-fit:contain;';
      el.appendChild(img);
    }
    const h = document.createElement('div');
    h.style.cssText = 'font-weight:700;font-size:12px;color:#261c47;';
    h.textContent = titleText;
    const p = document.createElement('div');
    p.style.cssText = 'font-size:10px;color:#64748b;font-weight:600;';
    p.textContent = descText;
    const btn = this.candyBtn(btnText, theme, enabled, onClick);
    btn.style.width = '100%';
    el.append(h, p, btn);
    return el;
  }
}
