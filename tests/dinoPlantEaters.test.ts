import { GROUPS } from '@/components/jungle/creatures/catalog';

import { bodyChecks } from './creatureChecks';

// The four-legged ones (horned, armoured, plated); the two-legged in their own file.
bodyChecks('dinosaurs: four-legged plant-eaters', GROUPS.plantEaters.slice(0, 17));
