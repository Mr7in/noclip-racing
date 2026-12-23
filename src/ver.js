// The map's files (public/city) and the models (public/models) carry their version in the address, so a browser keeps them for a
// week without asking the server again (public/_headers). Both versions come from vite.config.js: a hash of what is in the folder.
// Every request to those two folders goes through here; loaders of three.js do by themselves (their manager's URL modifier).
import { DefaultLoadingManager } from 'three';

export const cityUrl = f => `./city/${f}?v=${__CITY_VER__}`;
export const modelUrl = u => u.startsWith( './models/' ) && ! u.includes( '?' ) ? `${u}?v=${__MODELS_VER__}` : u;
DefaultLoadingManager.setURLModifier( modelUrl );
