
import { Game } from './main.js'; import { setupShot } from './shots.js';

const cv = document.getElementById('game'); cv.width = 1280; cv.height = 720;

const params = new URLSearchParams(location.search); const seedParam = params.get('seed'); const game = new Game(cv, { seed: seedParam ? (parseInt(seedParam, 10) >>> 0) : undefined,
});

const shot = params.get('shot'); if (shot) { setupShot(game, shot); for (let i = 0; i < 30; i++) game.stepOnce(1 / 60); game._buildUI(); game.renderOnce();
}

let last = performance.now(); function loop(now) { game.frame(now); last = now; requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__game = game;
