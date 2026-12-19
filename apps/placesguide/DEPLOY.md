# Deploy - places guide, per-country pack v3 (Turkey split into 7 parts)

Ship: index.html (replaced), places-index.json (replaced), and every places-*.json (new).

| file | places | bytes | region | md5 |
|---|---|---|---|---|
| places-AE.json | 28607 | 2,921,034 |  | abd62ed949d56ac5f10278b5bff01c03 |
| places-AE-transit.json | 2538 | 231,822 | transit | e086d756e3f8139e44802b7b64ed2200 |
| places-BH.json | 3147 | 345,100 |  | a39a35827ef10e6da7d0e6aaaba8a101 |
| places-BH-transit.json | 104 | 9,534 | transit | 65334f2fe50a7442a5810fabaf5a241c |
| places-EG.json | 19998 | 2,026,859 |  | 53bb9c365a9eaf12890daffdc861fea7 |
| places-EG-transit.json | 5867 | 584,810 | transit | 8217ce2af0c9211f633b97ad56b8311d |
| places-IQ.json | 66175 | 7,334,073 |  | 9a0f5c65e83b321848748cbd00db3fbc |
| places-IQ-transit.json | 1195 | 121,382 | transit | 7d0a3e85d9ddd26661c270fb2126b883 |
| places-JO.json | 7497 | 724,938 |  | c0fe68cf27acb3b5f6b5e85c0da155d0 |
| places-JO-transit.json | 217 | 21,783 | transit | f4c66f71e0b7b0fda3d2ee3c464443cd |
| places-KW.json | 6111 | 677,965 |  | 157a22476805d4538e3754e28000d581 |
| places-KW-transit.json | 66 | 6,536 | transit | aca6f2cd51a2d8361443556a24cc402d |
| places-OM.json | 9564 | 925,960 |  | 9c117da482040d87ec0880d8393dd6bb |
| places-OM-transit.json | 162 | 15,223 | transit | 14d20eeddf9af0b0aed891b56e9ddc09 |
| places-QA.json | 5703 | 577,413 |  | 49763aca73a0e05cd503a93f8fe3d5ae |
| places-QA-transit.json | 502 | 45,815 | transit | fbc71b98ec57396dea3f1ccc181867d1 |
| places-SA.json | 39910 | 3,779,100 |  | 34415b167ce7aa2ea206c638f36d59b9 |
| places-SA-transit.json | 2608 | 261,630 | transit | 16fe2bed6e80258b019366419d78f5bd |
| places-TR-aegean.json | 24202 | 2,170,798 | Aegean | 7e465065a867b67d96e42104572b8574 |
| places-TR-black-sea.json | 17018 | 1,483,484 | Black Sea | e2181a27354c5c91fda7fc09739ba2d0 |
| places-TR-central-anatolia.json | 26617 | 2,433,183 | Central Anatolia | 30c63df56d5306e6f5abeb879f277deb |
| places-TR-eastern-anatolia.json | 15845 | 1,455,417 | Eastern Anatolia | eb78f8acf43469c53b3ab65078e36be7 |
| places-TR-marmara.json | 65443 | 6,641,790 | Marmara | 89f1610d4d09a797e012b18cf6081a64 |
| places-TR-mediterranean.json | 28594 | 2,538,690 | Mediterranean | 2322f3ec070995f57ce98d06a91ee655 |
| places-TR-southeastern-anatolia.json | 22730 | 2,146,782 | Southeastern Anatolia | acb1d2c977ba52f15c9846326a9167da |
| places-TR-transit.json | 54962 | 4,753,155 | transit | a2671883f0dfba71d2caf58268813580 |
| places-index.json | - | 3,522 |  | 220aaa8dcaad572ea72c1738f6af04ea |
| index.html | - | 1,675,812 | - | 77523bf3b461da765a16558c138a937a |

Pack travels as places-pack-v3.tar.gz (see size/md5 in the message). Extract into apps/placesguide/ beside index.html.

The app fetches places-index.json (3.5 KB), then the part whose bounding box contains the viewport. Egypt loads at start. Turkey is one country entry with seven parts; only the part under the viewport is fetched, and loaded parts stay in memory.

Keep the old single-file places.json in place as the fallback if the index is missing.

Build notes: RTL plugin installed before map creation; refreshLabels at 1.4s/3.5s is a timed fix for a label-shaping race; the viewport hook retries until the map exists and a 1.2s interval backs it up.