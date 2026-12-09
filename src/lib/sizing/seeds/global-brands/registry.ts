import type { BrandSeed } from "../build";
import { BOOHOO } from "./boohoo";
import { BOOHOOMAN } from "./boohooman";
import { PRETTYLITTLETHING } from "./prettylittlething";
import { TRENDYOL } from "./trendyol";
import { LA_REDOUTE } from "./la-redoute";
import { KAREN_MILLEN } from "./karen-millen";
import { RIVER_ISLAND } from "./river-island";
import { ANGEL_ROCKET } from "./angel-rocket";
import { COAST } from "./coast";
import { BURTON } from "./burton";
import { CLUB_L_LONDON } from "./club-l-london";
import { KITE_CLOTHING } from "./kite-clothing";
import { SUNFERE } from "./sunfere";
import { JACK_JONES } from "./jack-jones";
import { DOROTHY_PERKINS, OASIS, WAREHOUSE, WALLIS, MISSPAP } from "./informational-guide";
import { MICAS } from "./micas";
import { CALVIN_KLEIN } from "./calvin-klein";
import { GODDIVA } from "./goddiva";
import { BLUE_VANILLA } from "./blue-vanilla";
import { PINK_VANILLA } from "./pink-vanilla";
import { EVER_PRETTY } from "./ever-pretty";
import { GEOX } from "./geox";
import { BATCH_1 } from "./registry-batch-1";
import { BATCH_2 } from "./registry-batch-2";
import { BATCH_3 } from "./registry-batch-3";
import { BATCH_4 } from "./registry-batch-4";
import { BATCH_5 } from "./registry-batch-5";
import { LACOSTE } from "./lacoste";

/**
 * Global brands extracted in the per-brand `BrandSeed` format (charts + coverage audit + discovery
 * record in one file). Ordered by when they were added; the key is each seed's own `brandKey`.
 */
export const EXTRACTED_BRANDS: BrandSeed[] = [BOOHOOMAN, TRENDYOL, BOOHOO, PRETTYLITTLETHING, LA_REDOUTE, KAREN_MILLEN, RIVER_ISLAND, ANGEL_ROCKET, COAST, BURTON, CLUB_L_LONDON, KITE_CLOTHING, DOROTHY_PERKINS, OASIS, WAREHOUSE, WALLIS, MISSPAP, SUNFERE, JACK_JONES, MICAS, CALVIN_KLEIN, GODDIVA, BLUE_VANILLA, PINK_VANILLA, EVER_PRETTY, GEOX, LACOSTE, ...BATCH_1, ...BATCH_2, ...BATCH_3, ...BATCH_4, ...BATCH_5];
