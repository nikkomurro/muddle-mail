// Picks the screen for the current state. A new screen is built only when the key changes;
// otherwise the screen on show is asked to update itself.
import { app } from './dom.ts';
import { myIx } from './online.ts';
import { HomeView } from './screens/home.ts';
import { LobbyView } from './screens/lobby.ts';
import { LocalTurn, PassView, SetupView } from './screens/local.ts';
import { RevealView } from './screens/reveal.ts';
import { OnlineTurn } from './screens/turn.ts';
import { WatchView } from './screens/watch.ts';
import { S, isHost, type View } from './state.ts';

export function render() {
  let k: string, v: () => View | void;
  const L = S.local,
    R = S.R;
  if (L) {
    k = 'L' + L.stage + L.n + '-' + L.r;
    v = L.stage === 'setup' ? SetupView : L.stage === 'pass' ? PassView : L.stage === 'turn' ? LocalTurn : RevealView;
  } else if (S.code && R) {
    if (R.status === 'lobby') {
      k = 'lobby' + isHost();
      v = LobbyView;
    } else if (R.status === 'play') {
      if (myIx() < 0) {
        k = 'watch';
        v = WatchView;
      } else {
        k = 't' + R.gid + R.round;
        v = OnlineTurn;
      }
    } else {
      k = 'rev' + R.gid + isHost();
      v = RevealView;
    }
  } else {
    k = 'home';
    v = HomeView;
  }
  if (k !== S.vkey) {
    S.view?.off?.();
    S.vkey = k;
    app.className = '';
    app.innerHTML = '';
    S.view = v() || {};
    scrollTo(0, 0);
  } else S.view!.up?.();
}
