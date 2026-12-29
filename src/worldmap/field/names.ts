import type { Rng } from '../../core/rng.js';
import type { MapBiome, SiteType } from './types.js';

const FIRST = ['Raven', 'Alder', 'Bram', 'Wester', 'Thorn', 'Elm', 'Hollow', 'Gold', 'Iron', 'Oaken', 'Silver', 'Wolf', 'Ash', 'King', 'Fair', 'Mill', 'Stag', 'Briar', 'Dun', 'Whit', 'Green', 'Hart', 'Black', 'Lark', 'Copper', 'Amber', 'Eagle', 'Marl', 'Winter', 'Red'];
const LAST = ['ford', 'field', 'ton', 'bury', 'wick', 'stead', 'brook', 'dale', 'bridge', 'ham', 'mere', 'holt', 'shire', 'gate', 'well'];
const COAST = ['haven', 'port', 'mouth', 'cove', 'strand', 'bay'];
const BIOME_FIRST: Partial<Record<MapBiome, string[]>> = {
  snow: ['Frost', 'Winter', 'White', 'Ice', 'Rime', 'Snow', 'North'], desert: ['Sun', 'Dune', 'Saffron', 'Ember', 'Sand', 'Mirage', 'Dust'],
  jungle: ['Vine', 'Jade', 'Fern', 'Parrot', 'Orchid', 'Emerald'], swamp: ['Mire', 'Fen', 'Bog', 'Mist', 'Reed'], mountain: ['Stone', 'High', 'Crag', 'Granite', 'Peak'],
  savanna: ['Lion', 'Amber', 'Sun', 'Tawny', 'Copper'],
};
const PEOPLE = ['Aldric', 'Mirela', 'Rowan', 'Isolde', 'Tobias', 'Maren', 'Edric', 'Wilona', 'Corin', 'Agnes', 'Osric', 'Linnea', 'Bertram', 'Freya'];
const EPITHET = ['Sunken', 'Forgotten', 'Silent', 'Broken', 'Weeping', 'Ancient', 'Shattered', 'Whispering', 'Pale', 'Crimson'];
const REALM_A = ['Val', 'Ar', 'El', 'Mor', 'Cal', 'Thal', 'Bel', 'Dor', 'Ost', 'Kar', 'Syl', 'Ner', 'Hal', 'Ys'];
const REALM_B = ['do', 'the', 'ma', 'ri', 'len', 'va', 'ga', 'no', 'dra', 'se'];
const REALM_C = ['ria', 'mar', 'dor', 'wyn', 'nia', 'heim', 'land', 'ros', 'thas', 'gard'];

export class NameMaker {
  private readonly used = new Set<string>();
  constructor(private readonly rng: Rng) {}
  reserve(name: string): void { this.used.add(name); }
  private unique(make: () => string): string {
    for (let t = 0; t < 40; t++) { const n = make(); if (!this.used.has(n)) { this.used.add(n); return n; } }
    const base = make();
    let i = 2;
    while (this.used.has(`${base} ${i}`)) i++;
    this.used.add(`${base} ${i}`);
    return `${base} ${i}`;
  }
  private place(biome: MapBiome, coastal: boolean): string {
    const r = this.rng, own = BIOME_FIRST[biome];
    return (own && r.chance(0.55) ? r.pick(own) : r.pick(FIRST)) + (coastal && r.chance(0.6) ? r.pick(COAST) : r.pick(LAST));
  }
  realm(): string { return this.unique(() => this.rng.pick(REALM_A) + (this.rng.chance(0.55) ? this.rng.pick(REALM_B) : '') + this.rng.pick(REALM_C)); }
  kingdom(): string { return this.unique(() => `${this.rng.pick(['Kingdom of', 'Duchy of', 'Crown of', 'League of'])} ${this.rng.pick(REALM_A)}${this.rng.pick(REALM_C)}`); }
  site(type: SiteType, biome: MapBiome, coastal: boolean): string {
    const r = this.rng, e = (): string => r.pick(EPITHET), p = (): string => r.pick(PEOPLE), first = (): string => (BIOME_FIRST[biome] && r.chance(0.5) ? r.pick(BIOME_FIRST[biome]!) : r.pick(FIRST));
    return this.unique(() => {
      switch (type) {
        case 'city': case 'town': return this.place(biome, coastal);
        case 'village': return r.chance(0.25) ? `Little ${this.place(biome, coastal)}` : this.place(biome, coastal);
        case 'port': return r.chance(0.5) ? `Port ${p()}` : first() + r.pick(COAST);
        case 'castle': return r.chance(0.5) ? `Castle ${first()}${r.pick(LAST)}` : `${first()} Keep`;
        case 'fortress': return r.chance(0.5) ? `Fort ${p()}` : `${first()} Bastion`;
        case 'mine': return `${first()}${r.pick(['vein', 'deep', 'pick', 'delve'])} Mine`;
        case 'farm': return `${p()}'s ${r.pick(['Farm', 'Fields', 'Orchard', 'Acre'])}`;
        case 'windmill': return `${p()}'s Mill`;
        case 'tower': return `${r.pick([`${p()}'s`, `The ${e()}`])} ${r.pick(['Tower', 'Spire', 'Beacon'])}`;
        case 'ruins': return `${e()} ${r.pick(['Halls', 'Ruins', 'Stones', 'Walls'])}`;
        case 'temple': return `Temple of the ${r.pick(['Dawn', 'Moon', 'Tides', 'Old Gods', 'Serpent', 'Evening Star'])}`;
        case 'cave': return `${e()} ${r.pick(['Cavern', 'Grotto', 'Hollow', 'Den'])}`;
        case 'oasis': return `${first()} Oasis`;
        case 'volcano': return `Mount ${r.pick(['Cinder', 'Ember', 'Ashmaw', 'Pyre', 'Scoria'])}`;
        case 'mountain': case 'snow-mountain': return `Mount ${first()}`;
        case 'forest': case 'pine-forest': return `${first()}wood`;
        case 'jungle': return `${first()} Jungle`;
        case 'hill': return `${first()} Hill`;
        case 'monster': return `The ${r.pick(['Deep', 'Grey', 'Tide', 'Black'])} Serpent`;
        case 'ship': return `The ${r.pick(['Merry', 'Swift', 'Lucky', 'Brave'])} ${r.pick(['Gull', 'Mermaid', 'Otter', 'Tide'])}`;
        case 'marker': return `${first()} Landmark`;
      }
    });
  }
}
