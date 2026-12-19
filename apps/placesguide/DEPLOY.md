# Deploy - places guide, per-country pack (v2)

Ship: index.html (replaced), places-index.json (new), and the per-country JSON files (new).

| file | places | bytes | md5 |
|---|---|---|---|
| places-AE.json | 28607 | 2,921,034 | abd62ed949d56ac5f10278b5bff01c03 |
| places-AE-transit.json | 2538 | 231,822 | e086d756e3f8139e44802b7b64ed2200 |
| places-BH.json | 3147 | 345,100 | a39a35827ef10e6da7d0e6aaaba8a101 |
| places-BH-transit.json | 104 | 9,534 | 65334f2fe50a7442a5810fabaf5a241c |
| places-EG.json | 19998 | 2,026,859 | 53bb9c365a9eaf12890daffdc861fea7 |
| places-EG-transit.json | 5867 | 584,810 | 8217ce2af0c9211f633b97ad56b8311d |
| places-IQ.json | 66175 | 7,334,073 | 9a0f5c65e83b321848748cbd00db3fbc |
| places-IQ-transit.json | 1195 | 121,382 | 7d0a3e85d9ddd26661c270fb2126b883 |
| places-JO.json | 7497 | 724,938 | c0fe68cf27acb3b5f6b5e85c0da155d0 |
| places-JO-transit.json | 217 | 21,783 | f4c66f71e0b7b0fda3d2ee3c464443cd |
| places-KW.json | 6111 | 677,965 | 157a22476805d4538e3754e28000d581 |
| places-KW-transit.json | 66 | 6,536 | aca6f2cd51a2d8361443556a24cc402d |
| places-OM.json | 9564 | 925,960 | 9c117da482040d87ec0880d8393dd6bb |
| places-OM-transit.json | 162 | 15,223 | 14d20eeddf9af0b0aed891b56e9ddc09 |
| places-QA.json | 5703 | 577,413 | 49763aca73a0e05cd503a93f8fe3d5ae |
| places-QA-transit.json | 502 | 45,815 | fbc71b98ec57396dea3f1ccc181867d1 |
| places-SA.json | 39910 | 3,779,100 | 34415b167ce7aa2ea206c638f36d59b9 |
| places-SA-transit.json | 2608 | 261,630 | 16fe2bed6e80258b019366419d78f5bd |
| places-TR.json | 200449 | 18,868,464 | 01f818da66a29373f8d9d8cf8747c86d |
| places-TR-transit.json | 54962 | 4,753,155 | a2671883f0dfba71d2caf58268813580 |
| places-index.json | - | 2,653 | 5a754d4c04b7209564ee5f0a538bbc77 |
| index.html | - | 1,674,882 | c834d991459c740fb2d7c87e7228de6e |

The pack travels as places-pack-v2.tar.gz (9,169,529 bytes, md5 9048503727459df5572aeec9ff2d492f). Extract its contents into apps/placesguide/ - the files must sit next to index.html and be served as plain .json.

Behaviour: the app fetches places-index.json (2.6 KB), then places-EG.json by default. Another country loads only when the map viewport settles inside it or its file is needed. The -transit.json files load only when the bus or train chip is chosen. If places-index.json is missing the app falls back to a single places.json.

Keep the old single-file places.json in place as the fallback; it costs nothing and it is the safety net if a country file is missing.

Build notes: RTL plugin installed before the map is created; refreshLabels at 1.4s and 3.5s is a timed fix for a label-shaping race, not dead code; index entries carry a parts[] list so a country can later be split into regions without a new code path.