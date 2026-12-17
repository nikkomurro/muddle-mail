// For someone who joins while a game is under way: they wait for the reveal and play in the next game.
import { $, app, ground } from '../dom.ts';
import { exit } from '../online.ts';
import { S, type View } from '../state.ts';

export function WatchView(): View {
  ground('guess');
  app.innerHTML = `<div class="mid gut"><h2>A round is under way</h2><p id="ws"></p><button class="link" id="lv">Leave</button></div>`;
  $('#lv').onclick = () => exit();
  const up = () =>
    ($('#ws').textContent =
      `They are on turn ${S.R!.round! + 1} of ${S.R!.total}. You will see the envelopes opened, and you are in for the next game.`);
  up();
  return { up };
}
