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
import { persistSave } from './storage.ts';
import type { SaveData, ZoneId } from './types.ts';

export type ModalTab = 'upgrades' | 'combos' | 'skins' | 'records';

const GAME_URL = 'https://daniell-santos.github.io/sky-dolphin/';

const ZONE_META: Record<ZoneId, { label: string; icon: string; rank: number }> = {
  submarino: { label: 'Submarino', icon: '🌊', rank: 0 },
  cidade: { label: 'Cidade', icon: '🏙️', rank: 1 },
  ceu: { label: 'Céu', icon: '☁️', rank: 2 },
  estratosfera: { label: 'Estratosfera', icon: '🌌', rank: 3 },
  espaco: { label: 'Espaço', icon: '🪐', rank: 4 },
  hiperespaco: { label: 'Galáxia', icon: '✨', rank: 5 },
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
    // Fall through to clipboard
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
  public open = false;

  constructor(container: HTMLElement, save: SaveData, onBuy: () => void) {
    this.save = save;
    this.onBuy = onBuy;

    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(11,17,32,0.8);backdrop-filter:blur(6px);z-index:30;padding:8px;';

    const card = document.createElement('div');
    card.style.cssText =
      'width:min(100%,660px);max-height:94%;display:flex;flex-direction:column;border-radius:16px;background:#14102e;border:2px solid rgba(125,211,252,0.4);color:#f8fafc;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.45);';

    const header = document.createElement('div');
    header.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid rgba(255,255,255,0.14);gap:8px;flex-shrink:0;';

    const titleWrap = document.createElement('div');
    titleWrap.style.cssText = 'font-weight:900;font-size:14px;display:flex;align-items:center;gap:8px;';
    this.headerTitleEl = document.createElement('span');
    this.headerTitleEl.textContent = 'LOJA SKY DOLPHIN';

    this.coinsEl = document.createElement('span');
    this.coinsEl.style.cssText =
      'background:rgba(253,224,71,0.18);color:#fde047;border:1px solid rgba(253,224,71,0.4);border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800;';
    titleWrap.append(this.headerTitleEl, this.coinsEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'FECHAR';
    closeBtn.style.cssText =
      'border:0;border-radius:9px;background:#ef4444;color:#fff;font-weight:800;font-size:11px;padding:5px 10px;cursor:pointer;';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hide();
    });

    header.append(titleWrap, closeBtn);

    const tabs = document.createElement('div');
    tabs.style.cssText =
      'display:flex;gap:6px;padding:6px 12px;border-bottom:1px solid rgba(255,255,255,0.1);overflow-x:auto;flex-shrink:0;';

    const tabDefs: Array<[ModalTab, string]> = [
      ['upgrades', 'Upgrades'],
      ['combos', 'Combos Malucos'],
      ['skins', 'Skins & Cores'],
      ['records', '🏆 Recordes'],
    ];
    tabDefs.forEach(([t, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.tab = t;
      btn.textContent = label;
      btn.style.cssText =
        'border:1px solid rgba(255,255,255,0.2);border-radius:9px;padding:5px 10px;font-size:11px;font-weight:800;cursor:pointer;background:#1e1b4b;color:#cbd5e1;white-space:nowrap;';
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

    // Floating toast (fortune cookie / share copied)
    this.toastEl = document.createElement('div');
    this.toastEl.style.cssText =
      'position:absolute;left:50%;top:16px;transform:translateX(-50%);display:none;max-width:90%;padding:9px 14px;border-radius:14px;background:rgba(20,16,46,0.95);border:2px solid #fde047;color:#f8fafc;font-size:12px;font-weight:800;text-align:center;z-index:40;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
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
      this.tab === 'records' ? 'RECORDES & CONQUISTAS' : 'LOJA SKY DOLPHIN';
    this.coinsEl.textContent = `🪙 ${this.save.coins}`;
    this.root.querySelectorAll<HTMLButtonElement>('button[data-tab]').forEach((b) => {
      const active = b.dataset.tab === this.tab;
      b.style.background = active ? (this.tab === 'records' ? '#f59e0b' : '#38bdf8') : '#1e1b4b';
      b.style.color = active ? '#0b1120' : '#cbd5e1';
    });

    this.bodyEl.innerHTML = '';

    if (this.tab === 'records') {
      this.renderRecordsTab();
      return;
    }

    if (this.tab === 'skins') {
      const colorBar = document.createElement('div');
      colorBar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center;';
      const lbl = document.createElement('span');
      lbl.textContent = 'Cor do Golfinho:';
      lbl.style.cssText = 'font-size:11px;font-weight:800;color:#cbd5e1;margin-right:2px;';
      colorBar.appendChild(lbl);
      for (const c of DOLPHIN_COLORS) {
        const owned = this.save.unlockedColors.includes(c.id);
        const eq = this.save.dolphinColor === c.id;
        const can = eq ? false : owned || this.save.coins >= c.cost;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = !can;
        btn.textContent = eq ? `● ${c.label}` : owned ? c.label : `${c.label} 🪙${c.cost}`;
        btn.style.cssText = `border:2px solid ${eq ? '#fde047' : c.swatch};border-radius:999px;padding:4px 9px;font-size:11px;font-weight:800;background:${eq ? c.swatch : 'rgba(255,255,255,0.06)'};color:${eq ? '#0b1120' : '#f8fafc'};cursor:${can ? 'pointer' : 'default'};opacity:${can || eq ? '1' : '0.6'};`;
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
    }

    const grid = document.createElement('div');
    grid.style.cssText =
      'display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:8px;';

    if (this.tab === 'upgrades') {
      for (const u of UPGRADES) {
        const lvl = this.save.upgrades[u.id];
        const maxed = lvl >= u.maxLevel;
        const cost = getUpgradeCost(u.id, lvl);
        const can = !maxed && this.save.coins >= cost;
        grid.appendChild(
          this.itemCard(
            `${u.icon} ${u.label}`,
            `${u.desc} (Nv ${lvl}/${u.maxLevel})`,
            maxed ? 'MÁXIMO' : `🪙 ${cost}`,
            maxed ? '#334155' : can ? '#22c55e' : '#475569',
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
    } else if (this.tab === 'combos') {
      for (const b of COMBO_OBJECTS) {
        const owned = this.save.unlockedBoosts.includes(b.id);
        const can = !owned && this.save.coins >= b.cost;
        grid.appendChild(
          this.itemCard(
            `${b.icon} ${b.label}`,
            b.desc,
            owned ? 'ATIVO' : `🪙 ${b.cost}`,
            owned ? '#0ea5e9' : can ? '#f59e0b' : '#475569',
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
    } else {
      for (const s of SKINS) {
        const owned = this.save.unlockedSkins.includes(s.id);
        const equipped = this.save.equippedSkin === s.id;
        const can = equipped ? false : owned || this.save.coins >= s.cost;
        grid.appendChild(
          this.itemCard(
            `${s.icon} ${s.label}`,
            s.desc,
            equipped ? 'EM USO' : owned ? 'USAR' : `🪙 ${s.cost}`,
            equipped ? '#ec4899' : owned ? '#38bdf8' : can ? '#f59e0b' : '#475569',
            can,
            () => {
              if (buyOrEquipSkin(this.save, s.id)) {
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

    // Action row: Share button
    const topBar = document.createElement('div');
    topBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';
    const highestRank = ZONE_META[this.save.highestZone]?.rank ?? 1;
    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.textContent = '📤 Compartilhar Recorde';
    shareBtn.style.cssText =
      'border:0;border-radius:10px;padding:6px 12px;background:#22c55e;color:#052e16;font-weight:900;font-size:11px;cursor:pointer;';
    shareBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const res = await shareRecord(this.save);
      this.showToast(
        res === 'shared'
          ? 'Recorde compartilhado!'
          : res === 'copied'
            ? 'Texto copiado! Cole no WhatsApp 🚀'
            : 'Não foi possível copiar agora.',
      );
    });
    const subInfo = document.createElement('span');
    subInfo.style.cssText = 'font-size:11px;color:#94a3b8;font-weight:700;';
    subInfo.textContent = `Conquistas: ${this.save.achievements.length}/${ACHIEVEMENTS.length}`;
    topBar.append(subInfo, shareBtn);
    wrap.appendChild(topBar);

    // Stats grid
    const statsGrid = document.createElement('div');
    statsGrid.style.cssText =
      'display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:6px;';
    const stats: Array<[string, string, string]> = [
      ['Altitude Máx', `${this.save.bestAltitudeM}m`, '#7dd3fc'],
      ['Distância Máx', `${this.save.bestDistanceM}m`, '#a5f3fc'],
      ['Pontuação Máx', `${this.save.bestScore}`, '#fde047'],
      ['Melhor Combo', `x${Math.max(1, this.save.bestCombo)}`, '#f472b6'],
      ['Rosquinhas', `${this.save.totalDonuts}`, '#ff99c8'],
      ['Partidas', `${this.save.totalRuns}`, '#cbd5e1'],
    ];
    for (const [label, val, color] of stats) {
      const box = document.createElement('div');
      box.style.cssText =
        'background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:6px;text-align:center;';
      box.innerHTML = `<div style="font-size:10px;color:#94a3b8;font-weight:700;">${label}</div><div style="font-size:13px;color:${color};font-weight:900;margin-top:1px;">${val}</div>`;
      statsGrid.appendChild(box);
    }
    wrap.appendChild(statsGrid);

    // Worlds badges
    const worldsRow = document.createElement('div');
    worldsRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;align-items:center;';
    (['cidade', 'ceu', 'estratosfera', 'espaco', 'hiperespaco'] as ZoneId[]).forEach((zid) => {
      const meta = ZONE_META[zid];
      const unlocked = meta.rank <= highestRank;
      const chip = document.createElement('span');
      chip.textContent = `${unlocked ? meta.icon : '🔒'} ${meta.label}`;
      chip.style.cssText = `font-size:10px;font-weight:800;padding:3px 7px;border-radius:999px;border:1px solid ${
        unlocked ? 'rgba(125,211,252,0.45)' : 'rgba(255,255,255,0.12)'
      };background:${unlocked ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.04)'};color:${
        unlocked ? '#f8fafc' : '#64748b'
      };`;
      worldsRow.appendChild(chip);
    });
    wrap.appendChild(worldsRow);

    // Achievements strip
    const achRow = document.createElement('div');
    achRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;';
    for (const a of ACHIEVEMENTS) {
      const got = this.save.achievements.includes(a.id);
      const chip = document.createElement('span');
      chip.textContent = `${got ? a.icon : '❔'} ${a.label}`;
      chip.style.cssText = `font-size:10px;font-weight:800;padding:3px 7px;border-radius:8px;border:1px solid ${
        got ? 'rgba(253,224,71,0.5)' : 'rgba(255,255,255,0.12)'
      };background:${got ? 'rgba(253,224,71,0.14)' : 'rgba(255,255,255,0.03)'};color:${
        got ? '#fde047' : '#64748b'
      };`;
      achRow.appendChild(chip);
    }
    wrap.appendChild(achRow);

    // Top 5 Runs table
    const tableWrap = document.createElement('div');
    tableWrap.style.cssText =
      'background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:7px 9px;';
    if (this.save.topRuns.length === 0) {
      tableWrap.innerHTML =
        '<div style="font-size:11px;color:#94a3b8;text-align:center;padding:6px 0;">Nenhuma partida ainda - toque em JOGAR para registrar seu Top 5!</div>';
    } else {
      const head = document.createElement('div');
      head.style.cssText =
        'display:grid;grid-template-columns:26px 1fr 56px 56px 86px 66px;gap:4px;font-size:10px;color:#94a3b8;font-weight:800;padding-bottom:4px;border-bottom:1px solid rgba(255,255,255,0.1);';
      head.innerHTML = '<span>#</span><span>Pontos</span><span>Alt.</span><span>Dist.</span><span>Mundo</span><span>Data</span>';
      tableWrap.appendChild(head);
      this.save.topRuns.forEach((r, idx) => {
        const meta = ZONE_META[r.zone] ?? ZONE_META.cidade;
        const row = document.createElement('div');
        row.style.cssText =
          'display:grid;grid-template-columns:26px 1fr 56px 56px 86px 66px;gap:4px;font-size:11px;font-weight:700;padding:4px 0;color:#e2e8f0;align-items:center;';
        const rankColor = idx === 0 ? '#fde047' : idx === 1 ? '#cbd5e1' : idx === 2 ? '#fdba74' : '#94a3b8';
        row.innerHTML = `<span style="color:${rankColor};font-weight:900;">#${idx + 1}</span><span style="color:#fde047;font-weight:900;">${r.score}</span><span>${r.altitudeM}m</span><span>${r.distanceM}m</span><span>${meta.icon} ${meta.label}</span><span style="font-size:10px;color:#94a3b8;">${r.date}</span>`;
        tableWrap.appendChild(row);
      });
    }
    wrap.appendChild(tableWrap);

    const note = document.createElement('div');
    note.style.cssText = 'font-size:10px;color:#94a3b8;text-align:center;';
    note.textContent = 'Recordes locais salvos neste aparelho.';
    wrap.appendChild(note);

    this.bodyEl.appendChild(wrap);
  }

  private itemCard(
    titleText: string,
    descText: string,
    btnText: string,
    btnColor: string,
    enabled: boolean,
    onClick: () => void,
  ): HTMLDivElement {
    const el = document.createElement('div');
    el.style.cssText =
      'background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:8px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;';
    const top = document.createElement('div');
    const h = document.createElement('div');
    h.style.cssText = 'font-weight:800;font-size:12px;color:#fff;';
    h.textContent = titleText;
    const p = document.createElement('div');
    p.style.cssText = 'font-size:11px;color:#cbd5e1;margin-top:2px;';
    p.textContent = descText;
    top.append(h, p);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = btnText;
    btn.disabled = !enabled;
    btn.style.cssText = `border:0;border-radius:9px;padding:6px;font-weight:900;font-size:11px;color:${
      btnColor === '#f59e0b' ? '#261c47' : '#fff'
    };background:${btnColor};cursor:${enabled ? 'pointer' : 'default'};opacity:${enabled ? '1' : '0.85'};`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    el.append(top, btn);
    return el;
  }
}
