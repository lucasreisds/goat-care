import type { ItemDef } from '../../character/pack/schema';
import { equipItem } from '../../core/wardrobe';
import { strings } from '../../i18n';
import type { AppContext } from '../context';
import { h } from '../dom';
import { itemName, slotLabel } from './itemList';

const t = strings.ui.giftPopup;

const CONFETTI = 18;
const COLORS = ['#ffcf5a', '#ff8fb1', '#7ad49a', '#8fb8ff', '#ffffff'];

interface Gift {
  from: string;
  item: ItemDef;
}

const queue: Array<{ ctx: AppContext; gift: Gift }> = [];
let showing = false;

/**
 * The "you got a gift" card: a gift box that pops open on a burst of confetti and reveals the item,
 * with a shortcut to put it on. Gifts that arrive together are shown one after the other.
 */
export function showGift(ctx: AppContext, gift: Gift): void {
  queue.push({ ctx, gift });
  if (!showing) next();
}

function next(): void {
  const entry = queue.shift();
  if (!entry) {
    showing = false;
    return;
  }
  showing = true;
  try {
    render(entry.ctx, entry.gift);
  } catch (error) {
    // never leave the queue stuck because one card could not be drawn
    console.error(error);
    next();
  }
}

function render(ctx: AppContext, { from, item }: Gift): void {
  const close = (): void => {
    overlay.classList.add('out');
    window.setTimeout(() => {
      overlay.remove();
      next();
    }, 220);
  };

  const canWear = equipItem(ctx.state, item, ctx.assets.pack.manifest).ok;
  const wear = (): void => {
    const result = equipItem(ctx.state, item, ctx.assets.pack.manifest);
    if (result.ok) {
      ctx.commit(result.state);
      ctx.toast(t.worn);
    }
    close();
  };

  const confetti = Array.from({ length: CONFETTI }, (_, i) => {
    const angle = (i / CONFETTI) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 90 + Math.random() * 90;
    return h('i', {
      class: 'gift-confetti',
      style: [
        `--dx:${Math.round(Math.cos(angle) * distance)}px`,
        `--dy:${Math.round(Math.sin(angle) * distance - 40)}px`,
        `--rot:${Math.round(Math.random() * 540 - 270)}deg`,
        `--color:${COLORS[i % COLORS.length]}`,
        `animation-delay:${(0.55 + Math.random() * 0.12).toFixed(2)}s`,
      ].join(';'),
    });
  });

  const overlay = h(
    'div',
    { class: 'gift-pop', role: 'dialog', 'aria-label': t.title },
    h(
      'div',
      { class: 'gift-card' },
      h('p', { class: 'gift-kicker' }, t.title),
      h(
        'div',
        { class: 'gift-stage' },
        h('div', { class: 'gift-rays' }),
        h('div', { class: 'gift-box', 'aria-hidden': 'true' }, '🎁'),
        h(
          'div',
          { class: 'gift-item' },
          h('img', { src: `${import.meta.env.BASE_URL}items/${item.file}`, alt: '', draggable: false }),
        ),
        ...confetti,
      ),
      h('p', { class: 'gift-from' }, t.from(from)),
      h('h2', { class: 'gift-name' }, itemName(item)),
      h('span', { class: 'gift-slot' }, slotLabel(item.slot)),
      h(
        'div',
        { class: 'gift-actions' },
        canWear && h('button', { class: 'btn primary', onClick: wear }, t.wearNow),
        h('button', { class: 'btn', onClick: close }, canWear ? t.later : t.close),
      ),
    ),
  );
  overlay.addEventListener('pointerdown', (e) => e.target === overlay && close());
  document.body.appendChild(overlay);
}
