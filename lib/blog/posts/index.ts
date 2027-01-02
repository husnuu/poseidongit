import type { BuiltinPost } from '../types'
import { alacati } from './alacati'
import { enGuzelKoylar } from './enGuzelKoylar'
import { gezilecekYerler } from './gezilecekYerler'
import { neYenir } from './neYenir'
import { neZaman } from './neZaman'
import { tekneMiBeachClubMi } from './tekneMiBeachClubMi'
import { tekneTuruRehberi } from './tekneTuruRehberi'
import { tekneyeNeAlinmali } from './tekneyeNeAlinmali'
import { ucGun } from './ucGun'

/** Site koduyla gelen yazılar. Panelde düzenlenince (ya da kaldırılınca) veritabanındaki hali geçerli olur. */
export const BUILTIN_POSTS: BuiltinPost[] = [
  gezilecekYerler,
  alacati,
  neZaman,
  neYenir,
  ucGun,
  tekneyeNeAlinmali,
  tekneTuruRehberi,
  tekneMiBeachClubMi,
  enGuzelKoylar,
]
