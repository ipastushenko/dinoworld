import { GROUPS } from '@/components/jungle/creatures/catalog';

import { bodyChecks } from './creatureChecks';

// The big and the fish-eating hunters (the small ones have their own file, run alongside).
bodyChecks('dinosaurs: big hunters', GROUPS.hunters.slice(1, 17));
