import { loadAtlas } from './render/art/atlas';
import { App } from './ui/app';

void loadAtlas().then(() => new App().start());
