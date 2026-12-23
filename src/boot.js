// The page's entry (index.html). A signed-in player's settings, garage and progress are fetched from the account first
// (src/cloudsave.js), then the game starts and reads its storage as it always did. A guest starts at once.
// The style sheets are imported here as well as in main.js, in the same order, so they stay in the page's own <link>s
// (sheets of a chunk that is imported later arrive later, and the loading screen would show unstyled).
import './menu.css';
import './ui.css';
import './ui-v2.css';
import './menu-v4.css';
import './pi.css';
import './bench.css';
import './phone-hud.css';
import { cloudBoot, cloudStart } from './cloudsave.js';
cloudBoot().finally( () => { cloudStart(); import( './main.js' ); } );
